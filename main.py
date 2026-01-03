"""
Приложение для учета доходов и расходов
Версия: 2.0.0
"""

import webview
import os
import sys
import logging
import json
import sqlite3
import uuid
from pathlib import Path
from datetime import datetime

# Минимизация консоли при запуске (только для Windows)
if sys.platform == 'win32':
    try:
        import ctypes
        kernel32 = ctypes.WinDLL('kernel32', use_last_error=True)
        user32 = ctypes.WinDLL('user32', use_last_error=True)
        
        # Получаем хэндл консоли
        hWnd = kernel32.GetConsoleWindow()
        if hWnd:
            # SW_MINIMIZE = 6
            user32.ShowWindow(hWnd, 6)
    except Exception:
        pass  # Если не получилось свернуть - не критично

# Настройка путей
BASE_DIR = Path(__file__).parent
STATIC_DIR = BASE_DIR / "static"
CONFIG_DIR = BASE_DIR / "config"
DATA_DIR = BASE_DIR / "data"
DB_DIR = BASE_DIR / "databases"
LOGS_DIR = BASE_DIR / "logs"

# Создание необходимых директорий
for directory in [STATIC_DIR, CONFIG_DIR, DATA_DIR, DB_DIR, LOGS_DIR]:
    directory.mkdir(exist_ok=True)

# Настройка логирования
log_file = LOGS_DIR / "app.log"
logging.basicConfig(
    level=logging.DEBUG,
    format='%(asctime)s - %(name)s - %(levelname)s - %(message)s',
    handlers=[
        logging.FileHandler(log_file, encoding='utf-8'),
        logging.StreamHandler(sys.stdout)
    ]
)
logger = logging.getLogger(__name__)


class FinanceAPI:
    """API для взаимодействия с приложением"""
    
    def __init__(self):
        self.config_file = CONFIG_DIR / "settings.json"
        self.current_year = datetime.now().year
        self.db_file = DB_DIR / f"finance_{self.current_year}.db"
        self._window = None  # Приватный атрибут - ссылка на окно приложения
        self.load_config()
        self.init_database()
        logger.info(f"FinanceAPI инициализирован (БД: {self.db_file.name})")
    
    def set_window(self, window):
        """Установка ссылки на окно приложения"""
        self._window = window
    
    def touch_database(self):
        """Обновить время модификации файла базы данных"""
        try:
            import os
            from datetime import datetime
            # Устанавливаем текущее время как время модификации
            os.utime(self.db_file, None)
        except Exception as e:
            logger.debug(f'Ошибка обновления времени БД: {e}')
    
    def init_database(self):
        """Инициализация базы данных SQLite"""
        logger.info(f'📊 Инициализация базы данных: {self.db_file}')
        
        conn = sqlite3.connect(self.db_file)
        cursor = conn.cursor()
        
        # Таблица доходов
        cursor.execute('''
            CREATE TABLE IF NOT EXISTS income (
                id INTEGER PRIMARY KEY AUTOINCREMENT,
                date TEXT NOT NULL,
                client TEXT NOT NULL,
                type TEXT NOT NULL,
                service TEXT NOT NULL,
                source TEXT NOT NULL,
                cost REAL NOT NULL,
                income REAL NOT NULL,
                bonus REAL NOT NULL,
                commission REAL NOT NULL,
                withdraw REAL NOT NULL,
                tax REAL NOT NULL,
                receipt INTEGER DEFAULT 0,
                created_at TEXT DEFAULT CURRENT_TIMESTAMP
            )
        ''')
        
        # Таблица расходов - создаем базовую структуру
        cursor.execute('''
            CREATE TABLE IF NOT EXISTS expenses (
                id INTEGER PRIMARY KEY AUTOINCREMENT,
                date TEXT NOT NULL UNIQUE,
                total REAL DEFAULT 0,
                created_at TEXT DEFAULT CURRENT_TIMESTAMP
            )
        ''')
        
        # Добавляем столбцы для категорий из конфигурации
        self._ensure_expense_columns(cursor)
        
        conn.commit()
        conn.close()
        logger.info('✅ База данных инициализирована')
    
    def _category_to_column(self, category_name):
        """Преобразование названия категории в название столбца БД"""
        # Транслитерация русских букв
        translit_map = {
            'а': 'a', 'б': 'b', 'в': 'v', 'г': 'g', 'д': 'd', 'е': 'e', 'ё': 'e',
            'ж': 'zh', 'з': 'z', 'и': 'i', 'й': 'y', 'к': 'k', 'л': 'l', 'м': 'm',
            'н': 'n', 'о': 'o', 'п': 'p', 'р': 'r', 'с': 's', 'т': 't', 'у': 'u',
            'ф': 'f', 'х': 'h', 'ц': 'ts', 'ч': 'ch', 'ш': 'sh', 'щ': 'sch',
            'ъ': '', 'ы': 'y', 'ь': '', 'э': 'e', 'ю': 'yu', 'я': 'ya'
        }
        
        slug = category_name.lower().strip()
        result = ''
        
        for char in slug:
            if char in translit_map:
                result += translit_map[char]
            elif char.isalnum() or char == '_':
                result += char
            elif char == ' ' or char == '-':
                result += '_'
        
        # Убираем множественные подчеркивания
        while '__' in result:
            result = result.replace('__', '_')
        
        result = result.strip('_')
        
        # Если название пустое или начинается с цифры, добавляем префикс
        if not result or result[0].isdigit():
            result = 'cat_' + result
        
        return result
    
    def _ensure_expense_columns(self, cursor):
        """Проверяет и создает столбцы для всех категорий расходов"""
        categories = self.config.get('expense_categories', [])
        
        # Получаем текущие столбцы таблицы
        cursor.execute("PRAGMA table_info(expenses)")
        existing_columns = {row[1] for row in cursor.fetchall()}
        
        # Добавляем недостающие столбцы
        for category in categories:
            column_name = self._category_to_column(category)
            if column_name not in existing_columns:
                try:
                    cursor.execute(f'ALTER TABLE expenses ADD COLUMN {column_name} REAL DEFAULT 0')
                    logger.info(f'✅ Добавлен столбец: {column_name} для категории "{category}"')
                except Exception as e:
                    logger.warning(f'⚠️ Не удалось добавить столбец {column_name}: {e}')
    
    def _get_category_mapping(self):
        """Создает маппинг русских названий категорий на названия столбцов"""
        categories = self.config.get('expense_categories', [])
        return {category: self._category_to_column(category) for category in categories}
    
    def calculate_income_data(self, cost, income, bonus, source, client_type):
        """Расчет комиссии, вывода и налога"""
        # Комиссия = Стоимость - Доход
        commission = cost - income
        
        # Вывод зависит от источника (ищем в конфигурации)
        withdraw = 0.0
        for src in self.config.get('sources', []):
            if isinstance(src, dict) and src.get('name') == source:
                withdraw = cost * (src.get('commission', 0.0) / 100.0)
                break
            elif isinstance(src, str) and src == source:
                # Обратная совместимость со старым форматом
                default_rates = {'Kwork': 3.0, 'Diktorov.net': 3.0, 'Direct': 0.0}
                withdraw = cost * (default_rates.get(source, 0.0) / 100.0)
                break
        
        # Налог зависит от типа заказчика
        tax_rates = {
            'ФЛ': 0.04,
            'ЮЛ': 0.06
        }
        tax = cost * tax_rates.get(client_type, 0.0)
        
        return {
            'commission': round(commission, 2),
            'withdraw': round(withdraw, 2),
            'tax': round(tax, 2)
        }
    
    def add_income(self, date, client, client_type, service, source, cost, income, bonus):
        """Добавление записи о доходе"""
        try:
            # Расчет комиссии, вывода и налога
            calculated = self.calculate_income_data(cost, income, bonus, source, client_type)
            
            conn = sqlite3.connect(self.db_file)
            cursor = conn.cursor()
            
            cursor.execute('''
                INSERT INTO income (date, client, type, service, source, cost, income, bonus, commission, withdraw, tax)
                VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
            ''', (date, client, client_type, service, source, cost, income, bonus, 
                  calculated['commission'], calculated['withdraw'], calculated['tax']))
            
            conn.commit()
            income_id = cursor.lastrowid
            conn.close()
            
            self.touch_database()  # Обновляем время модификации файла
            
            logger.info(f'✅ Доход добавлен: ID={income_id}, Заказчик={client}, Сумма={cost}')
            return {'success': True, 'id': income_id}
            
        except Exception as e:
            logger.error(f'❌ Ошибка добавления дохода: {e}')
            return {'success': False, 'error': str(e)}
    
    def load_income_data(self):
        """Загрузка данных о доходах"""
        try:
            conn = sqlite3.connect(self.db_file)
            conn.row_factory = sqlite3.Row
            cursor = conn.cursor()
            
            cursor.execute('SELECT * FROM income ORDER BY date DESC, id DESC')
            rows = cursor.fetchall()
            
            data = [dict(row) for row in rows]
            conn.close()
            
            logger.info(f'✅ Загружено {len(data)} записей доходов')
            return data
            
        except Exception as e:
            logger.error(f'❌ Ошибка загрузки доходов: {e}')
            return []
    
    def get_income(self, income_id):
        """Получить запись о доходе по ID"""
        try:
            conn = sqlite3.connect(self.db_file)
            conn.row_factory = sqlite3.Row
            cursor = conn.cursor()
            
            cursor.execute('SELECT * FROM income WHERE id = ?', (income_id,))
            row = cursor.fetchone()
            conn.close()
            
            if row:
                data = dict(row)
                logger.info(f'✅ Запись получена: ID={income_id}')
                return data
            else:
                logger.warning(f'⚠️ Запись не найдена: ID={income_id}')
                return None
                
        except Exception as e:
            logger.error(f'❌ Ошибка получения дохода: {e}')
            return None
    
    def update_income(self, income_id, date, client, client_type, service, source, cost, income, bonus):
        """Обновление записи о доходе"""
        try:
            # Расчет комиссии, вывода и налога
            calculated = self.calculate_income_data(cost, income, bonus, source, client_type)
            
            conn = sqlite3.connect(self.db_file)
            cursor = conn.cursor()
            
            cursor.execute('''
                UPDATE income 
                SET date=?, client=?, type=?, service=?, source=?, 
                    cost=?, income=?, bonus=?, commission=?, withdraw=?, tax=?
                WHERE id=?
            ''', (date, client, client_type, service, source, cost, income, bonus,
                  calculated['commission'], calculated['withdraw'], calculated['tax'], income_id))
            
            conn.commit()
            conn.close()
            
            self.touch_database()  # Обновляем время модификации файла
            
            logger.info(f'✅ Доход обновлен: ID={income_id}')
            return {'success': True}
            
        except Exception as e:
            logger.error(f'❌ Ошибка обновления дохода: {e}')
            return {'success': False, 'error': str(e)}
    
    def delete_income(self, income_id):
        """Удаление записи о доходе"""
        try:
            conn = sqlite3.connect(self.db_file)
            cursor = conn.cursor()
            
            cursor.execute('DELETE FROM income WHERE id = ?', (income_id,))
            conn.commit()
            conn.close()
            
            self.touch_database()  # Обновляем время модификации файла
            
            logger.info(f'✅ Доход удален: ID={income_id}')
            return {'success': True}
            
        except Exception as e:
            logger.error(f'❌ Ошибка удаления дохода: {e}')
            return {'success': False, 'error': str(e)}
    
    def update_receipt(self, income_id, receipt_status):
        """Обновление статуса чека"""
        try:
            conn = sqlite3.connect(self.db_file)
            cursor = conn.cursor()
            
            cursor.execute('UPDATE income SET receipt = ? WHERE id = ?', (receipt_status, income_id))
            conn.commit()
            conn.close()
            
            self.touch_database()  # Обновляем время модификации файла
            
            logger.info(f'✅ Статус чека обновлен: ID={income_id}, Статус={receipt_status}')
            return {'success': True}
            
        except Exception as e:
            logger.error(f'❌ Ошибка обновления чека: {e}')
            return {'success': False, 'error': str(e)}
    
    def add_expense(self, date, shop, medicine, animals, utilities, communication, transport, clothing, other):
        """Добавление записи о расходах"""
        try:
            total = shop + medicine + animals + utilities + communication + transport + clothing + other
            
            conn = sqlite3.connect(self.db_file)
            cursor = conn.cursor()
            
            cursor.execute('''
                INSERT INTO expenses (date, shop, medicine, animals, utilities, communication, transport, clothing, other, total)
                VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
            ''', (date, shop, medicine, animals, utilities, communication, transport, clothing, other, total))
            
            conn.commit()
            expense_id = cursor.lastrowid
            conn.close()
            
            self.touch_database()  # Обновляем время модификации файла
            
            logger.info(f'✅ Расход добавлен: ID={expense_id}, Итого={total}')
            return {'success': True, 'id': expense_id}
            
        except Exception as e:
            logger.error(f'❌ Ошибка добавления расхода: {e}')
            return {'success': False, 'error': str(e)}
    
    def add_or_update_expense(self, date, categories_data):
        """Добавление или обновление расхода (одна строка = один день)"""
        try:
            conn = sqlite3.connect(self.db_file)
            conn.row_factory = sqlite3.Row
            cursor = conn.cursor()
            
            # Получаем динамический маппинг
            category_mapping = self._get_category_mapping()
            
            # Проверяем что все столбцы существуют
            self._ensure_expense_columns(cursor)
            
            # Проверяем есть ли уже запись на эту дату
            cursor.execute('SELECT * FROM expenses WHERE date = ?', (date,))
            existing = cursor.fetchone()
            
            # Парсим JSON если пришла строка
            import json
            categories = json.loads(categories_data) if isinstance(categories_data, str) else categories_data
            
            # Преобразуем русские названия в столбцы БД
            mapped_categories = {}
            for ru_name, amount in categories.items():
                en_name = category_mapping.get(ru_name, self._category_to_column(ru_name))
                mapped_categories[en_name] = float(amount)
            
            # Считаем total
            total = sum(float(v) for v in mapped_categories.values())
            
            if existing:
                # Обновляем существующую запись - ПЛЮСУЕМ значения
                existing_dict = dict(existing)
                for category, amount in mapped_categories.items():
                    if category in existing_dict:
                        existing_dict[category] = float(existing_dict.get(category, 0)) + float(amount)
                
                # Пересчитываем total
                new_total = sum(float(v) for k, v in existing_dict.items() 
                               if k in category_mapping.values())
                
                # Формируем SET часть запроса
                set_parts = [f"{cat} = ?" for cat in mapped_categories.keys()]
                set_parts.append("total = ?")
                set_query = ", ".join(set_parts)
                
                values = [existing_dict[cat] for cat in mapped_categories.keys()]
                values.append(new_total)
                values.append(date)
                
                cursor.execute(f'UPDATE expenses SET {set_query} WHERE date = ?', values)
                
                logger.info(f'✅ Расход обновлен для {date}, новый итог: {new_total}')
                result_id = existing['id']
            else:
                # Создаем новую запись
                columns = ['date'] + list(mapped_categories.keys()) + ['total']
                placeholders = ['?'] * len(columns)
                values = [date] + list(mapped_categories.values()) + [total]
                
                query = f'INSERT INTO expenses ({", ".join(columns)}) VALUES ({", ".join(placeholders)})'
                cursor.execute(query, values)
                
                result_id = cursor.lastrowid
                logger.info(f'✅ Расход добавлен: ID={result_id}, Дата={date}, Итого={total}')
            
            conn.commit()
            conn.close()
            
            self.touch_database()  # Обновляем время модификации файла
            
            return {'success': True, 'id': result_id}
            
        except Exception as e:
            logger.error(f'❌ Ошибка добавления/обновления расхода: {e}')
            return {'success': False, 'error': str(e)}
    
    def get_expense(self, expense_id):
        """Получить запись о расходе по ID"""
        try:
            conn = sqlite3.connect(self.db_file)
            conn.row_factory = sqlite3.Row
            cursor = conn.cursor()
            
            cursor.execute('SELECT * FROM expenses WHERE id = ?', (expense_id,))
            row = cursor.fetchone()
            conn.close()
            
            if row:
                data = dict(row)
                
                # Создаем обратный маппинг (столбец БД -> русское название)
                category_mapping = self._get_category_mapping()
                reverse_mapping = {v: k for k, v in category_mapping.items()}
                
                # Преобразуем английские ключи в русские для фронтенда
                result = {'id': data['id'], 'date': data['date'], 'total': data.get('total', 0)}
                
                for db_column, ru_name in reverse_mapping.items():
                    if db_column in data:
                        result[ru_name] = data[db_column]
                
                logger.info(f'✅ Расход получен: ID={expense_id}')
                return result
            else:
                logger.warning(f'⚠️ Расход не найден: ID={expense_id}')
                return None
                
        except Exception as e:
            logger.error(f'❌ Ошибка получения расхода: {e}')
            return None
    
    def update_expense(self, expense_id, date, categories_data):
        """Обновление записи о расходе (замена, не сложение)"""
        try:
            import json
            categories = json.loads(categories_data) if isinstance(categories_data, str) else categories_data
            
            conn = sqlite3.connect(self.db_file)
            cursor = conn.cursor()
            
            # Получаем динамический маппинг
            category_mapping = self._get_category_mapping()
            
            # Преобразуем русские названия в столбцы БД
            mapped_categories = {}
            for ru_name, amount in categories.items():
                en_name = category_mapping.get(ru_name, self._category_to_column(ru_name))
                mapped_categories[en_name] = float(amount)
            
            # Считаем total
            total = sum(float(v) for v in mapped_categories.values())
            
            # Формируем SET часть запроса
            set_parts = [f"{cat} = ?" for cat in mapped_categories.keys()]
            set_parts.append("total = ?")
            set_parts.append("date = ?")
            set_query = ", ".join(set_parts)
            
            values = list(mapped_categories.values())
            values.append(total)
            values.append(date)
            values.append(expense_id)
            
            cursor.execute(f'UPDATE expenses SET {set_query} WHERE id = ?', values)
            
            conn.commit()
            conn.close()
            
            self.touch_database()  # Обновляем время модификации файла
            
            logger.info(f'✅ Расход обновлен: ID={expense_id}')
            return {'success': True}
            
        except Exception as e:
            logger.error(f'❌ Ошибка обновления расхода: {e}')
            return {'success': False, 'error': str(e)}
    
    def delete_expense(self, expense_id):
        """Удаление записи о расходе"""
        try:
            conn = sqlite3.connect(self.db_file)
            cursor = conn.cursor()
            
            cursor.execute('DELETE FROM expenses WHERE id = ?', (expense_id,))
            conn.commit()
            conn.close()
            
            self.touch_database()  # Обновляем время модификации файла
            
            logger.info(f'✅ Расход удален: ID={expense_id}')
            return {'success': True}
            
        except Exception as e:
            logger.error(f'❌ Ошибка удаления расхода: {e}')
            return {'success': False, 'error': str(e)}
    
    def load_expense_data(self):
        """Загрузка данных о расходах"""
        try:
            conn = sqlite3.connect(self.db_file)
            conn.row_factory = sqlite3.Row
            cursor = conn.cursor()
            
            cursor.execute('SELECT * FROM expenses ORDER BY date DESC, id DESC')
            rows = cursor.fetchall()
            
            # Создаем обратный маппинг (столбец БД -> русское название)
            category_mapping = self._get_category_mapping()
            reverse_mapping = {v: k for k, v in category_mapping.items()}
            
            # Преобразуем данные с русскими названиями
            data = []
            for row in rows:
                row_dict = dict(row)  # Конвертируем Row в dict
                item = {
                    'id': row_dict['id'], 
                    'date': row_dict['date'], 
                    'total': row_dict.get('total', 0)
                }
                
                for db_column, ru_name in reverse_mapping.items():
                    if db_column in row_dict:
                        item[ru_name] = row_dict[db_column]
                
                data.append(item)
            
            conn.close()
            
            logger.info(f'✅ Загружено {len(data)} записей расходов')
            return data
            
        except Exception as e:
            logger.error(f'❌ Ошибка загрузки расходов: {e}')
            return []
    
    def load_config(self):
        """Загрузка конфигурации"""
        try:
            if self.config_file.exists():
                with open(self.config_file, 'r', encoding='utf-8') as f:
                    self.config = json.load(f)
                logger.info("Конфигурация загружена")
            else:
                self.config = self.get_default_config()
                self.save_config()
                logger.info("Создана новая конфигурация")
        except Exception as e:
            logger.error(f"Ошибка загрузки конфигурации: {e}")
            self.config = self.get_default_config()
    
    def get_default_config(self):
        """Конфигурация по умолчанию"""
        return {
            "theme": "light",
            "currency": "₽",
            "sources": [
                {"name": "KWORK", "commission": 3.0},
                {"name": "DNET", "commission": 3.0},
                {"name": "DIRECT", "commission": 0.0},
                {"name": "OTHER", "commission": 0.0}
            ],
            "types": ["ФЛ", "ЮЛ"],
            "services": [
                "Озвучивание текста RU",
                "Озвучивание текста EN",
                "Озвучивание видео RU",
                "Озвучивание видео EN",
                "Перевод текста RU-EN",
                "Перевод текста EN-RU",
                "Обработка звука",
                "Обработка фото",
                "Графический дизайн",
                "Монтаж видео",
                "Монтаж видео и озвучивание RU",
                "Монтаж видео и озвучивание EN",
                "Перевод и озвучивание видео RU",
                "Перевод и озвучивание видео EN",
                "Перевод и озвучивание текста RU",
                "Перевод и озвучивание текста EN"
            ],
            "expense_categories": [
                "Магазин",
                "Фастфуд",
                "Дом",
                "М-плейс",
                "Аптеки",
                "Зоо",
                "ЖКХ",
                "Связь",
                "Авто",
                "Одежда",
                "Прочее"
            ],
            "self_employed_limit": 2400000,
            "self_employed_url": "https://lknpd.nalog.ru/",
            "usd_rate": 95.0,
            "usdt_rate": 95.0,
            "debug_mode": True,
            "window_settings": {
                "width": 1500,
                "height": 874,
                "resizable": True,
                "frameless": False
            }
        }
    
    def save_config(self):
        """Сохранение конфигурации"""
        try:
            with open(self.config_file, 'w', encoding='utf-8') as f:
                json.dump(self.config, f, ensure_ascii=False, indent=2)
            self.touch_database()  # Обновляем время модификации БД
            logger.info("Конфигурация сохранена")
        except Exception as e:
            logger.error(f"Ошибка сохранения конфигурации: {e}")
    
    def get_config(self):
        """Получение конфигурации"""
        return self.config
    
    def update_services(self, services):
        """Обновление списка услуг"""
        try:
            self.config['services'] = services
            self.save_config()
            logger.info(f'✅ Услуги обновлены: {len(services)} записей')
            return {'success': True}
        except Exception as e:
            logger.error(f'❌ Ошибка обновления услуг: {e}')
            return {'success': False, 'error': str(e)}
    
    def update_income_sources(self, sources):
        """Обновление источников доходов"""
        try:
            self.config['sources'] = sources
            self.save_config()
            logger.info(f'✅ Источники доходов обновлены: {len(sources)} записей')
            return {'success': True}
        except Exception as e:
            logger.error(f'❌ Ошибка обновления источников: {e}')
            return {'success': False, 'error': str(e)}
    
    def update_expense_categories(self, categories):
        """Обновление категорий расходов"""
        try:
            self.config['expense_categories'] = categories
            self.save_config()
            logger.info(f'✅ Категории расходов обновлены: {len(categories)} записей')
            return {'success': True}
        except Exception as e:
            logger.error(f'❌ Ошибка обновления категорий: {e}')
            return {'success': False, 'error': str(e)}
    
    def get_available_databases(self):
        """Получить список доступных баз данных"""
        try:
            from datetime import datetime
            databases = []
            
            for db_file in DB_DIR.glob("finance_*.db"):
                # Пропускаем резервные копии
                if '.backup.' in db_file.name:
                    continue
                    
                year = db_file.stem.replace('finance_', '')
                stat = db_file.stat()
                modified_time = datetime.fromtimestamp(stat.st_mtime)
                
                databases.append({
                    'year': year,
                    'filename': db_file.name,
                    'is_current': db_file == self.db_file,
                    'modified': modified_time.strftime('%Y-%m-%d %H:%M:%S'),
                    'size': stat.st_size
                })
            
            databases.sort(key=lambda x: x['year'], reverse=True)
            logger.info(f'✅ Найдено баз данных: {len(databases)}')
            return databases
        except Exception as e:
            logger.error(f'❌ Ошибка получения списка БД: {e}')
            return []
    
    def switch_database(self, year):
        """Переключиться на базу данных другого года"""
        try:
            new_db = DB_DIR / f"finance_{year}.db"
            
            if not new_db.exists():
                logger.warning(f'⚠️ База данных {new_db.name} не существует, создаю...')
                self.db_file = new_db
                self.init_database()
            else:
                self.db_file = new_db
            
            self.current_year = int(year)
            logger.info(f'✅ Переключено на БД: {self.db_file.name}')
            return {'success': True, 'database': self.db_file.name}
        except Exception as e:
            logger.error(f'❌ Ошибка переключения БД: {e}')
            return {'success': False, 'error': str(e)}
    
    def create_backup(self):
        """Создать резервную копию текущей базы данных"""
        try:
            import shutil
            
            # Имя резервной копии (только одна копия)
            backup_file = DB_DIR / f"finance_{self.current_year}.backup.db"
            
            # Копируем текущую БД
            shutil.copy2(self.db_file, backup_file)
            
            logger.info(f'✅ Резервная копия создана: {backup_file.name}')
            return {
                'success': True, 
                'backup_file': backup_file.name,
                'size': backup_file.stat().st_size
            }
        except Exception as e:
            logger.error(f'❌ Ошибка создания резервной копии: {e}')
            return {'success': False, 'error': str(e)}
    
    def restore_backup(self):
        """Восстановить базу данных из резервной копии"""
        try:
            import shutil
            
            backup_file = DB_DIR / f"finance_{self.current_year}.backup.db"
            
            if not backup_file.exists():
                logger.error('❌ Резервная копия не найдена')
                return {'success': False, 'error': 'Резервная копия не найдена'}
            
            # Создаём временную копию текущей БД на случай ошибки
            temp_file = DB_DIR / f"finance_{self.current_year}.temp.db"
            shutil.copy2(self.db_file, temp_file)
            
            try:
                # Восстанавливаем из резервной копии
                shutil.copy2(backup_file, self.db_file)
                
                # Удаляем временный файл
                temp_file.unlink()
                
                logger.info(f'✅ База данных восстановлена из резервной копии')
                return {'success': True}
            except Exception as restore_error:
                # Если что-то пошло не так, восстанавливаем из временной копии
                shutil.copy2(temp_file, self.db_file)
                temp_file.unlink()
                raise restore_error
                
        except Exception as e:
            logger.error(f'❌ Ошибка восстановления из резервной копии: {e}')
            return {'success': False, 'error': str(e)}
    
    def get_backup_info(self):
        """Получить информацию о резервной копии"""
        try:
            backup_file = DB_DIR / f"finance_{self.current_year}.backup.db"
            
            if not backup_file.exists():
                return {'exists': False}
            
            from datetime import datetime
            stat = backup_file.stat()
            modified_time = datetime.fromtimestamp(stat.st_mtime)
            
            return {
                'exists': True,
                'size': stat.st_size,
                'modified': modified_time.strftime('%Y-%m-%d %H:%M:%S')
            }
        except Exception as e:
            logger.error(f'❌ Ошибка получения информации о резервной копии: {e}')
            return {'exists': False, 'error': str(e)}
    
    def export_to_excel(self, data_json, filename):
        """Экспорт данных в Excel"""
        try:
            import json
            from openpyxl import Workbook
            from openpyxl.styles import Font, Alignment, PatternFill
            
            # Парсим JSON
            data = json.loads(data_json) if isinstance(data_json, str) else data_json
            
            wb = Workbook()
            ws = wb.active
            ws.title = "Доходы"
            
            # Заголовки
            headers = ['№', 'Дата', 'Заказчик', 'Тип', 'Услуга', 'Источник', 
                      'Стоимость', 'Доход', 'Бонус', 'Комиссия', 'Вывод', 'Налог']
            
            for col, header in enumerate(headers, 1):
                cell = ws.cell(row=1, column=col, value=header)
                cell.font = Font(bold=True)
                cell.fill = PatternFill(start_color="CCCCCC", end_color="CCCCCC", fill_type="solid")
                cell.alignment = Alignment(horizontal="center", vertical="center")
            
            # Данные
            for row_idx, item in enumerate(data, 2):
                ws.cell(row=row_idx, column=1, value=row_idx - 1)
                ws.cell(row=row_idx, column=2, value=item.get('date', ''))
                ws.cell(row=row_idx, column=3, value=item.get('client', ''))
                ws.cell(row=row_idx, column=4, value=item.get('type', ''))
                ws.cell(row=row_idx, column=5, value=item.get('service', ''))
                ws.cell(row=row_idx, column=6, value=item.get('source', ''))
                ws.cell(row=row_idx, column=7, value=item.get('cost', 0))
                ws.cell(row=row_idx, column=8, value=item.get('income', 0))
                ws.cell(row=row_idx, column=9, value=item.get('bonus', 0))
                ws.cell(row=row_idx, column=10, value=item.get('commission', 0))
                ws.cell(row=row_idx, column=11, value=item.get('withdraw', 0))
                ws.cell(row=row_idx, column=12, value=item.get('tax', 0))
            
            # Итоги
            if data:
                total_row = len(data) + 2
                ws.cell(row=total_row, column=1, value="ИТОГО:")
                ws.cell(row=total_row, column=1).font = Font(bold=True)
                
                ws.cell(row=total_row, column=7, value=sum(item.get('cost', 0) for item in data))
                ws.cell(row=total_row, column=8, value=sum(item.get('income', 0) for item in data))
                ws.cell(row=total_row, column=9, value=sum(item.get('bonus', 0) for item in data))
                ws.cell(row=total_row, column=10, value=sum(item.get('commission', 0) for item in data))
                ws.cell(row=total_row, column=11, value=sum(item.get('withdraw', 0) for item in data))
                ws.cell(row=total_row, column=12, value=sum(item.get('tax', 0) for item in data))
                
                for col in range(7, 13):
                    ws.cell(row=total_row, column=col).font = Font(bold=True)
            
            # Автоширина столбцов
            for column in ws.columns:
                max_length = 0
                column_letter = column[0].column_letter
                for cell in column:
                    try:
                        if len(str(cell.value)) > max_length:
                            max_length = len(str(cell.value))
                    except:
                        pass
                adjusted_width = min(max_length + 2, 50)
                ws.column_dimensions[column_letter].width = adjusted_width
            
            # Сохранение
            filepath = DATA_DIR / filename
            wb.save(filepath)
            
            logger.info(f'✅ Экспорт выполнен: {filepath}')
            return {'success': True, 'filepath': str(filepath)}
            
        except Exception as e:
            logger.error(f'❌ Ошибка экспорта в Excel: {e}')
            return {'success': False, 'error': str(e)}
    
    def get_savings_accounts(self):
        """Получение списка счетов сбережений"""
        return self.config.get('savings_accounts', [])
    
    def add_savings_account(self, name, tag, currency, gradient='purple', commission=0):
        """Добавление нового счета сбережений"""
        if 'savings_accounts' not in self.config:
            self.config['savings_accounts'] = []
        
        # Генерируем ID
        account_id = str(uuid.uuid4())
        
        account = {
            'id': account_id,
            'name': name,
            'tag': tag,
            'currency': currency,
            'gradient': gradient,
            'commission': float(commission),
            'amount': 0.0
        }
        
        self.config['savings_accounts'].append(account)
        self.save_config()
        logger.info(f'✅ Добавлен счет сбережений: {name} ({currency}, {gradient}, комиссия {commission}%)')
        
        return {'success': True, 'account': account}
    
    def update_savings_amount(self, account_id, amount):
        """Обновление суммы на счете"""
        accounts = self.config.get('savings_accounts', [])
        
        for account in accounts:
            if account['id'] == account_id:
                account['amount'] = float(amount)
                self.save_config()
                logger.info(f'✅ Обновлена сумма {account["name"]}: {amount}')
                return {'success': True}
        
        return {'success': False, 'error': 'Счет не найден'}
    
    def delete_savings_account(self, account_id):
        """Удаление счета сбережений"""
        accounts = self.config.get('savings_accounts', [])
        self.config['savings_accounts'] = [a for a in accounts if a['id'] != account_id]
        self.save_config()
        logger.info(f'✅ Удален счет сбережений: {account_id}')
        return {'success': True}
    
    def reorder_savings_accounts(self, account_ids_json):
        """Изменение порядка счетов"""
        account_ids = json.loads(account_ids_json)
        accounts = self.config.get('savings_accounts', [])
        accounts_dict = {a['id']: a for a in accounts}
        
        # Переупорядочиваем
        reordered = [accounts_dict[aid] for aid in account_ids if aid in accounts_dict]
        self.config['savings_accounts'] = reordered
        self.save_config()
        logger.info('✅ Порядок счетов обновлен')
        return {'success': True}
    
    def get_exchange_rates(self):
        """Получение курсов валют"""
        rates = {
            'usd': self.config.get('usd_rate', 95.0),
            'usdt': self.config.get('usdt_rate', 95.0)
        }
        return rates
    
    def save_usd_rate(self, rate):
        """Сохранение курса USD"""
        self.config['usd_rate'] = float(rate)
        self.save_config()
        logger.info(f'✅ Курс USD обновлен: {rate}')
        return {'success': True, 'rate': float(rate)}
    
    def save_usdt_rate(self, rate):
        """Сохранение курса USDT"""
        self.config['usdt_rate'] = float(rate)
        self.save_config()
        logger.info(f'✅ Курс USDT обновлен: {rate}')
        return {'success': True, 'rate': float(rate)}
    
    def fetch_usd_rate_online(self):
        """Получение курса USD из интернета"""
        try:
            import urllib.request
            import json
            
            # Используем API ЦБ РФ
            url = "https://www.cbr-xml-daily.ru/daily_json.js"
            
            with urllib.request.urlopen(url, timeout=10) as response:
                data = json.loads(response.read().decode('utf-8'))
                usd_rate = data['Valute']['USD']['Value']
                
                self.config['usd_rate'] = float(usd_rate)
                self.save_config()
                
                logger.info(f'✅ Курс USD загружен из интернета: {usd_rate}')
                return {'success': True, 'rate': float(usd_rate)}
                
        except Exception as e:
            logger.error(f'❌ Ошибка загрузки курса USD: {e}')
            return {'success': False, 'error': str(e)}
    
    def fetch_usdt_rate_online(self):
        """Получение курса USDT из интернета"""
        try:
            import urllib.request
            import json
            
            # USDT - это стейблкоин, привязанный к доллару США
            # Используем тот же источник что и для USD (ЦБ РФ)
            url = "https://www.cbr-xml-daily.ru/daily_json.js"
            
            with urllib.request.urlopen(url, timeout=10) as response:
                data = json.loads(response.read().decode('utf-8'))
                # USDT ≈ USD, используем курс доллара
                usdt_rate = data['Valute']['USD']['Value']
                
                self.config['usdt_rate'] = float(usdt_rate)
                self.save_config()
                
                logger.info(f'✅ Курс USDT загружен (на основе USD): {usdt_rate}')
                return {'success': True, 'rate': float(usdt_rate)}
                
        except Exception as e:
            logger.error(f'❌ Ошибка загрузки курса USDT: {e}')
            return {'success': False, 'error': str(e)}
    
    def save_self_employed_limit(self, limit):
        """Сохранение лимита самозанятого"""
        try:
            self.config['self_employed_limit'] = float(limit)
            self.save_config()
            logger.info(f'✅ Лимит самозанятого сохранен: {limit}')
            return {'success': True, 'limit': float(limit)}
        except Exception as e:
            logger.error(f'❌ Ошибка сохранения лимита самозанятого: {e}')
            return {'success': False, 'error': str(e)}
    
    def save_self_employed_url(self, url):
        """Сохранение ссылки на личный кабинет самозанятого"""
        try:
            self.config['self_employed_url'] = str(url)
            self.save_config()
            logger.info(f'✅ Ссылка ЛК самозанятого сохранена: {url}')
            return {'success': True, 'url': str(url)}
        except Exception as e:
            logger.error(f'❌ Ошибка сохранения ссылки ЛК: {e}')
            return {'success': False, 'error': str(e)}
    
    def save_debug_mode(self, debug_enabled):
        """Сохранение настройки debug режима"""
        try:
            self.config['debug_mode'] = bool(debug_enabled)
            self.save_config()
            logger.info(f'✅ Debug режим сохранен: {debug_enabled}')
            return {'success': True, 'debug_mode': bool(debug_enabled)}
        except Exception as e:
            logger.error(f'❌ Ошибка сохранения debug режима: {e}')
            return {'success': False, 'error': str(e)}
    
    def get_debug_mode(self):
        """Получение настройки debug режима"""
        return self.config.get('debug_mode', True)
    
    def save_window_settings(self, settings):
        """Сохранение настроек окна (размер, resizable, frameless)"""
        try:
            self.config['window_settings'] = {
                'width': int(settings.get('width', 1500)),
                'height': int(settings.get('height', 874)),
                'resizable': bool(settings.get('resizable', True)),
                'frameless': bool(settings.get('frameless', False))
            }
            self.save_config()
            logger.info(f'✅ Настройки окна сохранены: {self.config["window_settings"]}')
            return {'success': True, 'settings': self.config['window_settings']}
        except Exception as e:
            logger.error(f'❌ Ошибка сохранения настроек окна: {e}')
            return {'success': False, 'error': str(e)}
    
    def get_window_settings(self):
        """Получение настроек окна"""
        default_settings = {
            'width': 1500,
            'height': 874,
            'resizable': True,
            'frameless': False
        }
        return self.config.get('window_settings', default_settings)
    
    def minimize_window(self):
        """Сворачивание окна"""
        try:
            if self._window:
                self._window.minimize()
            return {'success': True}
        except Exception as e:
            logger.error(f'❌ Ошибка сворачивания окна: {e}')
            return {'success': False, 'error': str(e)}
    
    def toggle_fullscreen(self):
        """Переключение полноэкранного режима"""
        try:
            if self._window:
                self._window.toggle_fullscreen()
            return {'success': True}
        except Exception as e:
            logger.error(f'❌ Ошибка переключения полноэкранного режима: {e}')
            return {'success': False, 'error': str(e)}
    
    def close_window(self):
        """Закрытие окна"""
        try:
            if self._window:
                self._window.destroy()
            return {'success': True}
        except Exception as e:
            logger.error(f'❌ Ошибка закрытия окна: {e}')
            return {'success': False, 'error': str(e)}


def main():
    """Запуск приложения"""
    logger.info("=" * 50)
    logger.info("Запуск приложения Finance Tracker v2.0")
    logger.info("=" * 50)
    
    # Создание API
    api = FinanceAPI()
    
    # Путь к HTML файлу
    html_file = STATIC_DIR / "index.html"
    
    if not html_file.exists():
        logger.error(f"HTML файл не найден: {html_file}")
        return
    
    # Получаем настройки окна
    window_settings = api.get_window_settings()
    logger.info(f"Настройки окна: {window_settings}")
    
    # Создание окна приложения
    window = webview.create_window(
        title='Finance Tracker v2.0',
        url=str(html_file),
        width=window_settings['width'],
        height=window_settings['height'],
        resizable=window_settings['resizable'],
        frameless=window_settings['frameless'],
        easy_drag=window_settings['frameless'],  # easy_drag только для frameless окон
        js_api=api
    )
    
    # Устанавливаем ссылку на окно в API
    api.set_window(window)
    
    logger.info("Окно приложения создано")
    
    # Получаем настройку debug режима
    debug_mode = api.get_debug_mode()
    logger.info(f"Debug режим: {debug_mode}")
    
    # Запуск приложения
    webview.start(debug=debug_mode)
    
    logger.info("Приложение закрыто")


if __name__ == '__main__':
    try:
        main()
    except Exception as e:
        logger.critical(f"Критическая ошибка: {e}", exc_info=True)
        input("Нажмите Enter для выхода...")
