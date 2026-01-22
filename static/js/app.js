/**
 * Finance Tracker - Основной JavaScript файл
 */

// Ожидание загрузки DOM и готовности pywebview API
document.addEventListener('DOMContentLoaded', function() {
    console.log('🚀 Finance Tracker загружен');
    
    // Проверяем готовность pywebview API
    if (typeof pywebview !== 'undefined') {
        // API доступен сразу
        console.log('✅ pywebview API доступен');
        initializeApp();
    } else {
        // Ждем события ready от pywebview
        window.addEventListener('pywebviewready', function() {
            console.log('✅ pywebview API готов');
            initializeApp();
        });
        
        // Если через 1 секунду API все еще недоступен - запускаем в режиме разработки
        setTimeout(() => {
            if (typeof pywebview === 'undefined') {
                console.warn('⚠️ pywebview API недоступен, запуск в режиме разработки');
                initializeApp();
            }
        }, 1000);
    }
});

/**
 * Инициализация приложения
 */
function initializeApp() {
    console.log('⚙️ Инициализация приложения...');
    
    // Инициализация табов
    initializeTabs();
    
    // Инициализация кнопок
    initializeButtons();
    
    // Инициализация настроек
    initializeSettings();
    
    // Загрузка данных
    loadData();
    
    console.log('✅ Приложение инициализировано');
}

/**
 * Инициализация табов
 */
function initializeTabs() {
    const tabs = document.querySelectorAll('.tab');
    const tabContents = document.querySelectorAll('.tab-content');
    
    tabs.forEach(tab => {
        tab.addEventListener('click', function() {
            const targetId = this.getAttribute('data-tab');
            
            console.log(`📑 Клик на таб: ${targetId}`);
            
            // Удаляем активный класс со всех табов
            tabs.forEach(t => t.classList.remove('active'));
            tabContents.forEach(tc => {
                tc.classList.remove('active');
                tc.style.display = 'none'; // Принудительно скрываем
            });
            
            // Добавляем активный класс к выбранному табу
            this.classList.add('active');
            const targetContent = document.getElementById(targetId);
            if (targetContent) {
                targetContent.classList.add('active');
                targetContent.style.display = 'block'; // Принудительно показываем
                console.log(`✅ Таб ${targetId} активирован`);
            } else {
                console.error(`❌ Элемент ${targetId} не найден`);
            }
            
            // Перерисовываем данные для нужной вкладки
            if (targetId === 'income-tab') {
                console.log('🔄 Перезагрузка доходов из БД...');
                // Перезагружаем данные из БД вместо использования кэша
                if (typeof pywebview !== 'undefined') {
                    pywebview.api.load_income_data().then(data => {
                        renderIncomeTable(data);
                    });
                } else {
                    const incomeData = window.cachedIncomeData || [];
                    renderIncomeTable(incomeData);
                }
            } else if (targetId === 'expenses-tab') {
                console.log('🔄 Перерисовка расходов...');
                const expenseData = window.cachedExpenseData || [];
                console.log(`Данных в кэше: ${expenseData.length}`);
                renderExpenseTable(expenseData);
            } else if (targetId === 'analytics-tab') {
                console.log('🔄 Перерендер диаграммы аналитики...');
                // Перерендерим диаграмму через небольшую задержку
                setTimeout(() => {
                    if (waterfallChartInstance) {
                        waterfallChartInstance.render();
                    }
                }, 100);
            } else if (targetId === 'settings-tab') {
                console.log('🔄 Обновление списка баз данных...');
                // Обновляем список БД при каждом открытии настроек
                loadDatabaseList();
                updateBackupStatus();
            }
        });
    });
    
    console.log(`✅ Инициализировано ${tabs.length} табов`);
}

/**
 * Инициализация кнопок
 */
function initializeButtons() {
    // Кнопки управления окном
    const minimizeBtn = document.getElementById('minimizeBtn');
    const closeBtn = document.getElementById('closeBtn');
    
    if (minimizeBtn && typeof pywebview !== 'undefined') {
        minimizeBtn.addEventListener('click', () => {
            pywebview.api.minimize_window();
        });
    }
    
    if (closeBtn && typeof pywebview !== 'undefined') {
        closeBtn.addEventListener('click', () => {
            pywebview.api.close_window();
        });
    }
    
    // Кнопка "Добавить доход"
    const addIncomeBtn = document.getElementById('addIncomeBtn');
    if (addIncomeBtn) {
        addIncomeBtn.addEventListener('click', toggleAddIncomePanel);
    }
    
    // Кнопка "Личный кабинет"
    const personalCabinetBtn = document.getElementById('personalCabinetBtn');
    if (personalCabinetBtn) {
        personalCabinetBtn.addEventListener('click', openPersonalCabinet);
    }
    
    // Кнопка "Добавить расход"
    const addExpenseBtn = document.getElementById('addExpenseBtn');
    if (addExpenseBtn) {
        addExpenseBtn.addEventListener('click', toggleAddExpensePanel);
    }
    
    // Кнопки формы расхода
    const saveExpenseBtn = document.getElementById('saveExpenseBtn');
    const cancelExpenseBtn = document.getElementById('cancelExpenseBtn');
    
    if (saveExpenseBtn) {
        saveExpenseBtn.addEventListener('click', saveExpense);
    }
    
    if (cancelExpenseBtn) {
        cancelExpenseBtn.addEventListener('click', hideAddExpensePanel);
    }
    
    // Кнопка "Сохранить" в форме дохода
    const saveIncomeBtn = document.getElementById('saveIncomeBtn');
    if (saveIncomeBtn) {
        saveIncomeBtn.addEventListener('click', saveIncome);
    }
    
    // Кнопка "Отмена" в форме дохода
    const cancelIncomeBtn = document.getElementById('cancelIncomeBtn');
    if (cancelIncomeBtn) {
        cancelIncomeBtn.addEventListener('click', hideAddIncomePanel);
    }
    
    // Кнопка "Экспорт в Excel"
    const exportExcelBtn = document.getElementById('exportExcelBtn');
    if (exportExcelBtn) {
        exportExcelBtn.addEventListener('click', exportToExcel);
    }
    
    // Устанавливаем текущий месяц по умолчанию
    setCurrentMonth();
    
    // Обработчик изменения месяца для доходов
    const incomeMonthSelect = document.getElementById('incomeMonthSelect');
    if (incomeMonthSelect) {
        incomeMonthSelect.addEventListener('change', function() {
            const selectedMonth = this.value;
            console.log(`📅 Выбран месяц доходов: ${selectedMonth}`);
            
            const dateRangePanel = document.getElementById('incomeDateRangePanel');
            
            // Показываем/скрываем панель выбора дат
            if (selectedMonth === 'custom') {
                dateRangePanel.classList.remove('hidden');
            } else {
                dateRangePanel.classList.add('hidden');
                filterIncomeData();
            }
        });
    }
    
    // Обработчики кнопок панели диапазона дат доходов
    const applyIncomeDateRangeBtn = document.getElementById('applyIncomeDateRangeBtn');
    const cancelIncomeDateRangeBtn = document.getElementById('cancelIncomeDateRangeBtn');
    
    if (applyIncomeDateRangeBtn) {
        applyIncomeDateRangeBtn.addEventListener('click', filterIncomeData);
    }
    
    if (cancelIncomeDateRangeBtn) {
        cancelIncomeDateRangeBtn.addEventListener('click', function() {
            document.getElementById('incomeDateRangePanel').classList.add('hidden');
            document.getElementById('incomeMonthSelect').value = 'all';
            filterIncomeData();
        });
    }
    
    // Обработчик изменения месяца для расходов
    const expenseMonthSelect = document.getElementById('expenseMonthSelect');
    if (expenseMonthSelect) {
        expenseMonthSelect.addEventListener('change', function() {
            const selectedMonth = this.value;
            console.log(`📅 Выбран месяц расходов: ${selectedMonth}`);
            
            const dateRangePanel = document.getElementById('expenseDateRangePanel');
            
            // Показываем/скрываем панель выбора дат
            if (selectedMonth === 'custom') {
                dateRangePanel.classList.remove('hidden');
            } else {
                dateRangePanel.classList.add('hidden');
                filterExpenseData();
            }
        });
    }
    
    // Обработчики кнопок панели диапазона дат расходов
    const applyExpenseDateRangeBtn = document.getElementById('applyExpenseDateRangeBtn');
    const cancelExpenseDateRangeBtn = document.getElementById('cancelExpenseDateRangeBtn');
    
    if (applyExpenseDateRangeBtn) {
        applyExpenseDateRangeBtn.addEventListener('click', filterExpenseData);
    }
    
    if (cancelExpenseDateRangeBtn) {
        cancelExpenseDateRangeBtn.addEventListener('click', function() {
            document.getElementById('expenseDateRangePanel').classList.add('hidden');
            document.getElementById('expenseMonthSelect').value = 'all';
            filterExpenseData();
        });
    }
    
    // Кнопки резервного копирования
    const createBackupBtn = document.getElementById('createBackupBtn');
    const restoreBackupBtn = document.getElementById('restoreBackupBtn');
    
    if (createBackupBtn) {
        createBackupBtn.addEventListener('click', createBackup);
    }
    
    if (restoreBackupBtn) {
        restoreBackupBtn.addEventListener('click', restoreBackup);
    }
}

/**
 * Установка текущего месяца в селекторе
 */
function setCurrentMonth() {
    const incomeMonthSelect = document.getElementById('incomeMonthSelect');
    const expenseMonthSelect = document.getElementById('expenseMonthSelect');
    const analyticsMonthSelect = document.getElementById('analyticsMonthSelect');
    
    const currentMonth = new Date().getMonth() + 1; // getMonth() возвращает 0-11
    
    if (incomeMonthSelect) {
        incomeMonthSelect.value = currentMonth.toString();
        console.log(`📅 Установлен текущий месяц доходов: ${currentMonth}`);
    }
    
    if (expenseMonthSelect) {
        expenseMonthSelect.value = currentMonth.toString();
        console.log(`📅 Установлен текущий месяц расходов: ${currentMonth}`);
    }
    
    if (analyticsMonthSelect) {
        analyticsMonthSelect.value = currentMonth.toString();
        console.log(`📅 Установлен текущий месяц аналитики: ${currentMonth}`);
    }
}

/**
 * Применить фильтрацию по текущему месяцу
 */
function applyCurrentMonthFilter() {
    console.log('🔍 Применение фильтра по текущему месяцу...');
    
    const incomeMonthSelect = document.getElementById('incomeMonthSelect');
    if (incomeMonthSelect && window.cachedIncomeData) {
        const selectedMonth = incomeMonthSelect.value;
        if (selectedMonth !== 'all') {
            const filteredData = window.cachedIncomeData.filter(item => {
                const itemDate = new Date(item.date);
                const itemMonth = itemDate.getMonth() + 1;
                return itemMonth === parseInt(selectedMonth);
            });
            console.log(`Отфильтровано доходов: ${filteredData.length} из ${window.cachedIncomeData.length}`);
            renderIncomeTable(filteredData, false);
        }
    }
    
    const expenseMonthSelect = document.getElementById('expenseMonthSelect');
    if (expenseMonthSelect && window.cachedExpenseData) {
        const selectedMonth = expenseMonthSelect.value;
        if (selectedMonth !== 'all') {
            const filteredData = window.cachedExpenseData.filter(item => {
                const itemDate = new Date(item.date);
                const itemMonth = itemDate.getMonth() + 1;
                return itemMonth === parseInt(selectedMonth);
            });
            console.log(`Отфильтровано расходов: ${filteredData.length} из ${window.cachedExpenseData.length}`);
            renderExpenseTable(filteredData, false);
        }
    }
}

/**
 * Переключение панели добавления дохода
 */
function toggleAddIncomePanel() {
    const addIncomePanel = document.getElementById('addIncomePanel');
    if (addIncomePanel) {
        const isHidden = addIncomePanel.classList.contains('hidden');
        
        if (isHidden) {
            // Устанавливаем текущую дату
            const dateInput = document.getElementById('incomeDate');
            if (dateInput) {
                const today = new Date().toISOString().split('T')[0];
                dateInput.value = today;
            }
            
            addIncomePanel.classList.remove('hidden');
            console.log('📝 Открыта форма добавления дохода');
        } else {
            hideAddIncomePanel();
        }
    }
}

/**
 * Скрыть панель добавления дохода
 */
function hideAddIncomePanel() {
    const addIncomePanel = document.getElementById('addIncomePanel');
    if (addIncomePanel) {
        addIncomePanel.classList.add('hidden');
        
        // Очистка формы
        document.getElementById('incomeDate').value = '';
        document.getElementById('incomeClient').value = '';
        
        // Устанавливаем первые значения для селектов
        const typeSelect = document.getElementById('incomeType');
        if (typeSelect && typeSelect.options.length > 0) {
            typeSelect.selectedIndex = 0;
        }
        
        const serviceSelect = document.getElementById('incomeService');
        if (serviceSelect && serviceSelect.options.length > 0) {
            serviceSelect.selectedIndex = 0;
        }
        
        const sourceSelect = document.getElementById('incomeSource');
        if (sourceSelect && sourceSelect.options.length > 0) {
            sourceSelect.selectedIndex = 0;
        }
        
        document.getElementById('incomeCost').value = '';
        document.getElementById('incomeIncome').value = '';
        document.getElementById('incomeBonus').value = '0';
        
        // Сбрасываем режим редактирования
        editingIncomeId = null;
        
        // Восстанавливаем заголовок и кнопку
        const panelTitle = document.querySelector('#addIncomePanel h3');
        if (panelTitle) {
            panelTitle.textContent = 'Добавить доход';
        }
        
        const saveBtn = document.getElementById('saveIncomeBtn');
        if (saveBtn) {
            saveBtn.textContent = 'Сохранить';
        }
        
        console.log('❌ Форма добавления дохода закрыта');
    }
}

/**
 * Обработка нажатия Enter в форме дохода
 */
function handleIncomeFormKeyPress(event) {
    if (event.key === 'Enter') {
        event.preventDefault();
        saveIncome();
    }
}

// Добавляем обработчики Enter ко всем полям формы дохода
document.addEventListener('DOMContentLoaded', function() {
    const incomeFormFields = [
        'incomeDate', 'incomeClient', 'incomeType', 
        'incomeService', 'incomeSource', 'incomeCost', 
        'incomeIncome', 'incomeBonus'
    ];
    
    incomeFormFields.forEach(fieldId => {
        const field = document.getElementById(fieldId);
        if (field) {
            field.addEventListener('keypress', handleIncomeFormKeyPress);
        }
    });
});

/**
 * Сохранение дохода
 */
function saveIncome() {
    console.log('💾 Начало сохранения дохода...');
    
    // Получаем значения из формы
    const date = document.getElementById('incomeDate').value;
    const client = document.getElementById('incomeClient').value.trim();
    const clientType = document.getElementById('incomeType').value;
    const service = document.getElementById('incomeService').value;
    const source = document.getElementById('incomeSource').value;
    const cost = parseFloat(document.getElementById('incomeCost').value) || 0;
    let income = parseFloat(document.getElementById('incomeIncome').value) || 0;
    const bonus = parseFloat(document.getElementById('incomeBonus').value) || 0;
    
    // Если доход не заполнен, приравниваем к стоимости
    if (income === 0 && cost > 0) {
        income = cost;
        console.log('ℹ️ Доход не указан, установлен равным стоимости:', income);
    }
    
    console.log('📝 Данные формы:', { date, client, clientType, service, source, cost, income, bonus });
    
    // Валидация
    if (!date || !client || !clientType || !service || !source) {
        console.error('❌ Валидация не пройдена: не все обязательные поля заполнены');
        showMessage('Заполните все обязательные поля', 'error');
        return;
    }
    
    if (cost <= 0) {
        console.error('❌ Валидация не пройдена: стоимость <= 0');
        showMessage('Стоимость должна быть больше нуля', 'error');
        return;
    }
    
    console.log('✅ Валидация пройдена');
    
    // Проверяем доступность API
    if (typeof pywebview === 'undefined') {
        console.error('❌ pywebview API недоступен!');
        showMessage('API недоступен. Перезапустите приложение.', 'error');
        return;
    }
    
    if (!pywebview.api) {
        console.error('❌ pywebview.api не определен!');
        showMessage('API не инициализирован. Перезапустите приложение.', 'error');
        return;
    }
    
    console.log('✅ pywebview API доступен, отправка данных...');
    
    // Проверяем режим редактирования
    if (editingIncomeId) {
        // Режим редактирования
        console.log(`✏️ Обновление записи ID: ${editingIncomeId}`);
        pywebview.api.update_income(editingIncomeId, date, client, clientType, service, source, cost, income, bonus).then(result => {
            console.log('📥 Ответ от API:', result);
            
            if (result.success) {
                console.log(`✅ Доход успешно обновлен! ID: ${editingIncomeId}`);
                showMessage('Изменения сохранены', 'success');
                hideAddIncomePanel();
                loadData(); // Перезагружаем данные
            } else {
                console.error('❌ Ошибка от API:', result.error);
                showMessage('Ошибка обновления дохода: ' + result.error, 'error');
            }
        }).catch(err => {
            console.error('❌ Исключение при вызове API:', err);
            showMessage('Произошла ошибка при обновлении дохода: ' + err.message, 'error');
        });
    } else {
        // Режим добавления
        pywebview.api.add_income(date, client, clientType, service, source, cost, income, bonus).then(result => {
            console.log('📥 Ответ от API:', result);
            
            if (result.success) {
                console.log(`✅ Доход успешно добавлен! ID: ${result.id}`);
                showMessage('Доход успешно добавлен', 'success');
                hideAddIncomePanel();
                loadData(); // Перезагружаем данные
            } else {
                console.error('❌ Ошибка от API:', result.error);
                showMessage('Ошибка добавления дохода: ' + result.error, 'error');
            }
        }).catch(err => {
            console.error('❌ Исключение при вызове API:', err);
            showMessage('Произошла ошибка при добавлении дохода: ' + err.message, 'error');
        });
    }
}

/**
 * Открытие личного кабинета
 */
function openPersonalCabinet() {
    window.open('https://lknpd.nalog.ru/', '_blank');
    console.log('🔗 Открыт личный кабинет НПД');
}

/**
 * Показать модальное окно добавления расхода
 */
function showAddExpenseModal() {
    showMessage('Функция добавления расходов в разработке', 'info');
}

/**
 * Загрузка данных через pywebview API
 */
function loadData() {
    console.log('📥 Загрузка данных...');
    
    // Проверяем доступность API
    if (typeof pywebview !== 'undefined') {
        console.log('✅ pywebview API доступен');
        
        // Загрузка конфигурации
        pywebview.api.get_config().then(config => {
            console.log('⚙️ Конфигурация загружена:', config);
            window.appConfig = config; // Сохраняем конфиг глобально
            populateSelects(config);
        }).catch(err => {
            console.error('❌ Ошибка загрузки конфигурации:', err);
        });
        
        // Загрузка доходов
        pywebview.api.load_income_data().then(incomeData => {
            console.log(`📊 Загружено доходов: ${incomeData.length}`);
            renderIncomeTable(incomeData);
            // Инициализируем filteredIncomeData
            window.filteredIncomeData = incomeData;
            // Применяем фильтр по текущему месяцу после загрузки
            setTimeout(() => applyCurrentMonthFilter(), 100);
        }).catch(err => {
            console.error('❌ Ошибка загрузки доходов:', err);
        });
        
        // Загрузка расходов
        pywebview.api.load_expense_data().then(expenseData => {
            console.log(`📊 Загружено расходов: ${expenseData.length}`);
            renderExpenseTable(expenseData);
            
            // Обновляем аналитику после загрузки всех данных
            setTimeout(() => {
                if (window.cachedIncomeData && window.cachedExpenseData) {
                    // Проверяем что CanvasJS загружен
                    if (typeof CanvasJS !== 'undefined') {
                        filterAnalyticsData();
                    } else {
                        console.warn('⚠️ CanvasJS еще не загружен, откладываем инициализацию');
                        setTimeout(() => filterAnalyticsData(), 500);
                    }
                }
            }, 200);
        }).catch(err => {
            console.error('❌ Ошибка загрузки расходов:', err);
        });
    } else {
        console.warn('⚠️ pywebview API недоступен (режим разработки)');
        // Загрузка тестовых данных для разработки
        loadMockData();
    }
}

/**
 * Заполнение выпадающих списков из конфигурации
 */
function populateSelects(config) {
    // Типы заказчиков
    const typeSelect = document.getElementById('incomeType');
    if (typeSelect && config.types) {
        typeSelect.innerHTML = '';
        config.types.forEach(type => {
            const option = document.createElement('option');
            option.value = type;
            option.textContent = type;
            typeSelect.appendChild(option);
        });
    }
    
    // Услуги
    const serviceSelect = document.getElementById('incomeService');
    if (serviceSelect && config.services) {
        serviceSelect.innerHTML = '';
        config.services.forEach(service => {
            const option = document.createElement('option');
            option.value = service;
            option.textContent = service;
            serviceSelect.appendChild(option);
        });
    }
    
    // Источники (поддержка старого и нового формата)
    const sourceSelect = document.getElementById('incomeSource');
    if (sourceSelect && config.sources) {
        sourceSelect.innerHTML = '';
        config.sources.forEach(source => {
            const sourceName = typeof source === 'string' ? source : source.name;
            const option = document.createElement('option');
            option.value = sourceName;
            option.textContent = sourceName;
            sourceSelect.appendChild(option);
        });
    }
    
    // Заполняем списки в настройках
    populateSettingsLists(config);
}

/**
 * Загрузка тестовых данных для разработки
 */
function loadMockData() {
    console.log('🧪 Загрузка тестовых данных (режим разработки)');
    
    // Тестовая конфигурация
    const mockConfig = {
        "theme": "light",
        "currency": "₽",
        "sources": [
            {"name": "Kwork", "commission": 3.0},
            {"name": "Diktorov.net", "commission": 3.0},
            {"name": "Direct", "commission": 0.0},
            {"name": "Other", "commission": 0.0}
        ],
        "types": ["ЮЛ", "ФЛ", "ДР"],
        "services": [
            "Озвучка",
            "Перевод",
            "Talking Head",
            "Редактирование видео",
            "Субтитры",
            "Другое"
        ],
        "expense_categories": [
            "Магазин",
            "Медицина",
            "Животные",
            "Коммунальные",
            "Связь",
            "Транспорт",
            "Одежда",
            "Прочее"
        ]
    };
    
    populateSelects(mockConfig);
    renderIncomeTable([]);
    renderExpenseTable([]);
}

/**
 * Отрисовка таблицы доходов
 */
function renderIncomeTable(data, saveToCache = true) {
    console.log(`🎨 Отрисовка таблицы доходов: ${data.length} записей`);
    
    // Кэшируем только полные данные (не отфильтрованные)
    if (saveToCache) {
        window.cachedIncomeData = data;
    }
    
    const tbody = document.getElementById('incomeTableBody');
    if (!tbody) {
        console.error('❌ Элемент incomeTableBody не найден');
        return;
    }
    
    // Очищаем таблицу
    tbody.innerHTML = '';
    
    if (data.length === 0) {
        tbody.innerHTML = `
            <tr class="empty-state">
                <td colspan="14">
                    <div class="empty-message">
                        <svg class="empty-icon" viewBox="0 0 24 24" fill="none" xmlns="http://www.w3.org/2000/svg">
                            <path d="M9 11L12 14L22 4M21 12V19C21 19.5304 20.7893 20.0391 20.4142 20.4142C20.0391 20.7893 19.5304 21 19 21H5C4.46957 21 3.96086 20.7893 3.58579 20.4142C3.21071 20.0391 3 19.5304 3 19V5C3 4.46957 3.21071 3.96086 3.58579 3.58579C3.96086 3.21071 4.46957 3 5 3H16" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/>
                        </svg>
                        <p>Нет данных о доходах</p>
                        <p class="empty-hint">Нажмите "Добавить доход" чтобы начать учет</p>
                    </div>
                </td>
            </tr>
        `;
        return;
    }
    
    // Сортируем данные по дате (старые вверху - хронологический порядок)
    const sortedData = [...data].sort((a, b) => {
        // 1. Сортировка по дате
        const dateA = new Date(a.date);
        const dateB = new Date(b.date);
        
        if (dateA.getTime() !== dateB.getTime()) {
            return dateB - dateA; // Новые даты сверху
        }
        
        // 2. Если даты одинаковые - сортируем по времени создания
        return (b.id || 0) - (a.id || 0);
    });
    
    sortedData.forEach((item, index) => {
        const row = document.createElement('tr');
        row.setAttribute('data-id', item.id || index);
        row.innerHTML = `
            <td>${sortedData.length - index}</td>
            <td>${formatDate(item.date)}</td>
            <td>${escapeHtml(item.client)}</td>
            <td>${escapeHtml(item.type)}</td>
            <td>${escapeHtml(item.service)}</td>
            <td><span class="badge ${getSourceBadgeClass(item.source)}">${escapeHtml(item.source)}</span></td>
            <td class="amount positive">${formatCurrency(item.cost)}</td>
            <td class="amount positive">${formatCurrency(item.income)}</td>
            <td class="amount positive">${formatCurrency(item.bonus)}</td>
            <td class="amount negative column-commission">${formatCurrency(item.commission)}</td>
            <td class="amount negative column-withdraw">${formatCurrency(item.withdraw)}</td>
            <td class="amount negative column-tax">${formatCurrency(item.tax)}</td>
            <td>
                <div class="table-actions">
                    <button class="table-action-btn copy-service" title="Копировать услугу" data-service="${escapeHtml(item.service)}" data-source="${escapeHtml(item.source)}">
                        <svg viewBox="0 0 24 24" fill="none" xmlns="http://www.w3.org/2000/svg">
                            <path d="M8 16H6C5.46957 16 4.96086 15.7893 4.58579 15.4142C4.21071 15.0391 4 14.5304 4 14V6C4 5.46957 4.21071 4.96086 4.58579 4.58579C4.96086 4.21071 5.46957 4 6 4H14C14.5304 4 15.0391 4.21071 15.4142 4.58579C15.7893 4.96086 16 5.46957 16 6V8M10 12H18C19.1046 12 20 12.8954 20 14V20C20 21.1046 19.1046 22 18 22H10C8.89543 22 8 21.1046 8 20V14C8 12.8954 8.89543 12 10 12Z" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/>
                        </svg>
                    </button>
                    <button class="table-action-btn copy-cost" title="Копировать стоимость" data-cost="${item.cost}">
                        <svg viewBox="0 0 24 24" fill="none" xmlns="http://www.w3.org/2000/svg">
                            <path d="M12 2V22M17 5H9.5C8.57174 5 7.6815 5.36875 7.02513 6.02513C6.36875 6.6815 6 7.57174 6 8.5C6 9.42826 6.36875 10.3185 7.02513 10.9749C7.6815 11.6313 8.57174 12 9.5 12H14.5C15.4283 12 16.3185 12.3687 16.9749 13.0251C17.6313 13.6815 18 14.5717 18 15.5C18 16.4283 17.6313 17.3185 16.9749 17.9749C16.3185 18.6313 15.4283 19 14.5 19H6" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/>
                        </svg>
                    </button>
                    <button class="table-action-btn toggle-receipt ${item.receipt ? 'receipt-active' : ''}" title="${item.receipt ? 'Чек пробит' : 'Чек не пробит'}" data-id="${item.id}" data-receipt="${item.receipt}">
                        <svg viewBox="0 0 24 24" fill="none" xmlns="http://www.w3.org/2000/svg">
                            <path d="M9 11L12 14L22 4M21 12V19C21 19.5304 20.7893 20.0391 20.4142 20.4142C20.0391 20.7893 19.5304 21 19 21H5C4.46957 21 3.96086 20.7893 3.58579 20.4142C3.21071 20.0391 3 19.5304 3 19V5C3 4.46957 3.21071 3.96086 3.58579 3.58579C3.96086 3.21071 4.46957 3 5 3H16" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/>
                        </svg>
                    </button>
                </div>
            </td>
            <td>
                <div class="table-actions">
                    <button class="table-action-btn edit" title="Редактировать" data-id="${item.id}">
                        <svg viewBox="0 0 24 24" fill="none" xmlns="http://www.w3.org/2000/svg">
                            <path d="M11 4H4C3.46957 4 2.96086 4.21071 2.58579 4.58579C2.21071 4.96086 2 5.46957 2 6V20C2 20.5304 2.21071 21.0391 2.58579 21.4142C2.96086 21.7893 3.46957 22 4 22H18C18.5304 22 19.0391 21.7893 19.4142 21.4142C19.7893 21.0391 20 20.5304 20 20V13M18.5 2.5C18.8978 2.10217 19.4374 1.87868 20 1.87868C20.5626 1.87868 21.1022 2.10217 21.5 2.5C21.8978 2.89782 22.1213 3.43739 22.1213 4C22.1213 4.56261 21.8978 5.10217 21.5 5.5L12 15L8 16L9 12L18.5 2.5Z" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/>
                        </svg>
                    </button>
                    <button class="table-action-btn delete" title="Удалить" data-id="${item.id}">
                        <svg viewBox="0 0 24 24" fill="none" xmlns="http://www.w3.org/2000/svg">
                            <path d="M3 6H5H21M19 6V20C19 20.5304 18.7893 21.0391 18.4142 21.4142C18.0391 21.7893 17.5304 22 17 22H7C6.46957 22 5.96086 21.7893 5.58579 21.4142C5.21071 21.0391 5 20.5304 5 20V6M8 6V4C8 3.46957 8.21071 2.96086 8.58579 2.58579C8.96086 2.21071 9.46957 2 10 2H14C14.5304 2 15.0391 2.21071 15.4142 2.58579C15.7893 2.96086 16 3.46957 16 4V6" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/>
                        </svg>
                    </button>
                </div>
            </td>
        `;
        tbody.appendChild(row);
    });
    
    // Подсчитываем итоговые суммы
    const totals = {
        cost: 0,
        income: 0,
        bonus: 0,
        commission: 0,
        withdraw: 0,
        tax: 0
    };
    
    data.forEach(item => {
        totals.cost += item.cost || 0;
        totals.income += item.income || 0;
        totals.bonus += item.bonus || 0;
        totals.commission += item.commission || 0;
        totals.withdraw += item.withdraw || 0;
        totals.tax += item.tax || 0;
    });
    
    // Добавляем итоговую строку (скрыта в интерфейсе, но будет в экспорте)
    const totalRow = document.createElement('tr');
    totalRow.classList.add('income-totals-row'); // Добавляем класс для скрытия
    totalRow.style.fontWeight = 'bold';
    totalRow.style.backgroundColor = 'var(--color-bg-hover)';
    totalRow.innerHTML = `
        <td colspan="6">ИТОГО:</td>
        <td class="amount positive">${formatCurrency(totals.cost)}</td>
        <td class="amount positive">${formatCurrency(totals.income)}</td>
        <td class="amount positive">${formatCurrency(totals.bonus)}</td>
        <td class="amount negative column-commission">${formatCurrency(totals.commission)}</td>
        <td class="amount negative column-withdraw">${formatCurrency(totals.withdraw)}</td>
        <td class="amount negative column-tax">${formatCurrency(totals.tax)}</td>
        <td></td>
        <td></td>
    `;
    tbody.appendChild(totalRow);
    
    // Добавляем обработчики
    attachIncomeTableHandlers();
}

/**
 * Получение класса для бейджа источника
 */
function getSourceBadgeClass(source) {
    const sourceMap = {
        'KWORK': 'warning',
        'DNET': 'success',
        'DIRECT': 'info',
        'Other': '',
        'Другое': ''
    };
    return sourceMap[source] || '';
}

/**
 * Присоединяем обработчики к кнопкам таблицы доходов
 */
function attachIncomeTableHandlers() {
    // Кнопки копирования услуги
    document.querySelectorAll('.copy-service').forEach(btn => {
        btn.addEventListener('click', function() {
            const service = this.getAttribute('data-service');
            const source = this.getAttribute('data-source');
            const textToCopy = `${service} ${source}`;
            copyToClipboard(textToCopy, 'Услуга скопирована');
        });
    });
    
    // Кнопки копирования стоимости
    document.querySelectorAll('.copy-cost').forEach(btn => {
        btn.addEventListener('click', function() {
            const cost = this.getAttribute('data-cost');
            copyToClipboard(cost, 'Стоимость скопирована');
        });
    });
    
    // Кнопки переключения статуса чека
    document.querySelectorAll('.toggle-receipt').forEach(btn => {
        btn.addEventListener('click', function() {
            const incomeId = this.getAttribute('data-id');
            const isActive = this.classList.contains('receipt-active');
            const newStatus = isActive ? 0 : 1;
            
            this.classList.toggle('receipt-active');
            
            if (isActive) {
                this.setAttribute('title', 'Чек не пробит');
                console.log('✅ Чек помечен как не пробитый');
            } else {
                this.setAttribute('title', 'Чек пробит');
                console.log('✅ Чек помечен как пробитый');
            }
            
            // Сохраняем в БД
            if (typeof pywebview !== 'undefined' && incomeId) {
                pywebview.api.update_receipt(parseInt(incomeId), newStatus).then(result => {
                    if (result.success) {
                        console.log('💾 Статус чека сохранен в БД');
                    }
                }).catch(err => {
                    console.error('❌ Ошибка сохранения статуса чека:', err);
                });
            }
        });
    });
    
    // Кнопки редактирования
    document.querySelectorAll('.table-action-btn.edit').forEach(btn => {
        btn.addEventListener('click', function() {
            const incomeId = this.getAttribute('data-id');
            console.log('✏️ Редактирование записи:', incomeId);
            editIncome(incomeId);
        });
    });
    
    // Кнопки удаления
    document.querySelectorAll('.table-action-btn.delete').forEach(btn => {
        btn.addEventListener('click', async function() {
            const incomeId = this.getAttribute('data-id');
            
            const confirmed = await showConfirmModal('Удаление записи', 'Удалить данную строку?');
            if (!confirmed) return;
            
            if (typeof pywebview !== 'undefined' && incomeId) {
                pywebview.api.delete_income(parseInt(incomeId)).then(result => {
                    if (result.success) {
                        showMessage('Запись удалена', 'success');
                        loadData(); // Перезагружаем данные
                    } else {
                        showMessage('Ошибка удаления: ' + result.error, 'error');
                    }
                }).catch(err => {
                    console.error('❌ Ошибка удаления:', err);
                    showMessage('Произошла ошибка при удалении', 'error');
                });
            } else {
                console.warn('⚠️ pywebview API недоступен');
            }
        });
    });
}

/**
 * Копирование текста в буфер обмена
 */
function copyToClipboard(text, message) {
    // Используем современный API clipboard если доступен
    if (navigator.clipboard && navigator.clipboard.writeText) {
        navigator.clipboard.writeText(text).then(() => {
            console.log(`📋 Скопировано: ${text}`);
            showMessage(message || 'Скопировано в буфер обмена', 'success');
        }).catch(err => {
            console.error('❌ Ошибка копирования:', err);
            fallbackCopyToClipboard(text, message);
        });
    } else {
        fallbackCopyToClipboard(text, message);
    }
}

/**
 * Запасной способ копирования (для старых браузеров)
 */
function fallbackCopyToClipboard(text, message) {
    const textArea = document.createElement('textarea');
    textArea.value = text;
    textArea.style.position = 'fixed';
    textArea.style.left = '-999999px';
    document.body.appendChild(textArea);
    textArea.select();
    
    try {
        document.execCommand('copy');
        console.log(`📋 Скопировано (fallback): ${text}`);
        showMessage(message || 'Скопировано в буфер обмена', 'success');
    } catch (err) {
        console.error('❌ Ошибка копирования (fallback):', err);
        showMessage('Не удалось скопировать', 'error');
    }
    
    document.body.removeChild(textArea);
}

/**
 * Отрисовка таблицы расходов
 */
function renderExpenseTable(data, saveToCache = true) {
    console.log(`🎨 Отрисовка таблицы расходов: ${data.length} записей`);
    
    // Кэшируем только полные данные
    if (saveToCache) {
        window.cachedExpenseData = data;
    }
    
    const tbody = document.getElementById('expenseTableBody');
    const thead = document.querySelector('#expenseTable thead tr');
    
    if (!tbody || !thead) {
        console.error('❌ Элементы таблицы расходов не найдены');
        return;
    }
    
    // Сортируем данные по дате (старые вверху - хронологический порядок)
    const sortedData = [...data].sort((a, b) => {
        // Сортировка по дате (старые даты вверху)
        const dateA = new Date(a.date);
        const dateB = new Date(b.date);
            
        if (dateA.getTime() !== dateB.getTime()) {
            return dateB - dateA; // Новые даты сверху
        }
            
        // Если даты одинаковые - сортируем по времени создания (ID)
        return (b.id || 0) - (a.id || 0);
    });
    
    // Получаем актуальные категории из конфигурации
    if (typeof pywebview !== 'undefined') {
        pywebview.api.get_config().then(config => {
            // Обновляем заголовки таблицы
            thead.innerHTML = `
                <th>Дата</th>
                ${config.expense_categories.map(cat => `<th>${cat}</th>`).join('')}
                <th>Всего</th>
                <th>Действия</th>
            `;
            
            // Очищаем tbody
            tbody.innerHTML = '';
            
            if (data.length === 0) {
                const colspan = 3 + config.expense_categories.length; // Дата, категории, Всего, Действия
                tbody.innerHTML = `
                    <tr class="empty-state">
                        <td colspan="${colspan}">
                            <div class="empty-message">
                                <svg class="empty-icon" viewBox="0 0 24 24" fill="none" xmlns="http://www.w3.org/2000/svg">
                                    <path d="M16 11V7C16 5.93913 15.5786 4.92172 14.8284 4.17157C14.0783 3.42143 13.0609 3 12 3C10.9391 3 9.92172 3.42143 9.17157 4.17157C8.42143 4.92172 8 5.93913 8 7V11M5 11H19L20 21H4L5 11Z" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/>
                                </svg>
                                <p>Нет данных о расходах</p>
                                <p class="empty-hint">Нажмите "Добавить расход" чтобы начать учет</p>
                            </div>
                        </td>
                    </tr>
                `;
            } else {
                // Отрисовка данных расходов
                sortedData.forEach((item, index) => {  // Изменено: data -> sortedData
                    const row = document.createElement('tr');
                    
                    let html = `
                        <td>${formatDate(item.date)}</td>
                    `;
                    
                    // Добавляем столбцы категорий
                    config.expense_categories.forEach(category => {
                        const amount = item[category] || 0;
                        html += `<td class="amount negative">${formatCurrency(amount)}</td>`;
                    });
                    
                    // Итого
                    html += `<td class="amount negative" style="font-weight: bold;">${formatCurrency(item.total || 0)}</td>`;
                    
                    // Действия
                    html += `
                        <td>
                            <div class="table-actions">
                                <button class="table-action-btn edit-expense" title="Редактировать" data-id="${item.id}">
                                    <svg viewBox="0 0 24 24" fill="none" xmlns="http://www.w3.org/2000/svg">
                                        <path d="M11 4H4C3.46957 4 2.96086 4.21071 2.58579 4.58579C2.21071 4.96086 2 5.46957 2 6V20C2 20.5304 2.21071 21.0391 2.58579 21.4142C2.96086 21.7893 3.46957 22 4 22H18C18.5304 22 19.0391 21.7893 19.4142 21.4142C19.7893 21.0391 20 20.5304 20 20V13M18.5 2.5C18.8978 2.10217 19.4374 1.87868 20 1.87868C20.5626 1.87868 21.1022 2.10217 21.5 2.5C21.8978 2.89782 22.1213 3.43739 22.1213 4C22.1213 4.56261 21.8978 5.10217 21.5 5.5L12 15L8 16L9 12L18.5 2.5Z" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/>
                                    </svg>
                                </button>
                                <button class="table-action-btn delete-expense" title="Удалить" data-id="${item.id}">
                                    <svg viewBox="0 0 24 24" fill="none" xmlns="http://www.w3.org/2000/svg">
                                        <path d="M3 6H5H21M8 6V4C8 3.46957 8.21071 2.96086 8.58579 2.58579C8.96086 2.21071 9.46957 2 10 2H14C14.5304 2 15.0391 2.21071 15.4142 2.58579C15.7893 2.96086 16 3.46957 16 4V6M19 6V20C19 20.5304 18.7893 21.0391 18.4142 21.4142C18.0391 21.7893 17.5304 22 17 22H7C6.46957 22 5.96086 21.7893 5.58579 21.4142C5.21071 21.0391 5 20.5304 5 20V6H19Z" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/>
                                    </svg>
                                </button>
                            </div>
                        </td>
                    `;
                    
                    row.innerHTML = html;
                    tbody.appendChild(row);
                });
                
                // Добавляем обработчики кнопок
                attachExpenseTableHandlers();
            }
        });
    } else {
        // Режим разработки
        tbody.innerHTML = '';
        if (data.length === 0) {
            tbody.innerHTML = `
                <tr class="empty-state">
                    <td colspan="11">
                        <div class="empty-message">
                            <p>Нет данных о расходах</p>
                        </div>
                    </td>
                </tr>
            `;
        }
    }
}

/**
 * Подключение обработчиков для таблицы расходов
 */
function attachExpenseTableHandlers() {
    // Кнопки редактирования
    document.querySelectorAll('.edit-expense').forEach(btn => {
        btn.addEventListener('click', function() {
            const expenseId = this.getAttribute('data-id');
            editExpense(expenseId);
        });
    });
    
    // Кнопки удаления
    document.querySelectorAll('.delete-expense').forEach(btn => {
        btn.addEventListener('click', async function() {
            const expenseId = this.getAttribute('data-id');
            
            const confirmed = await showConfirmModal('Удаление расхода', 'Удалить данную строку?');
            if (!confirmed) return;
            
            if (typeof pywebview !== 'undefined') {
                pywebview.api.delete_expense(parseInt(expenseId)).then(result => {
                    if (result.success) {
                        showMessage('Расход удален', 'success');
                        loadData();
                    } else {
                        showMessage('Ошибка удаления: ' + result.error, 'error');
                    }
                });
            }
        });
    });
}

/**
 * Форматирование даты
 */
function formatDate(dateString) {
    const date = new Date(dateString);
    const day = String(date.getDate()).padStart(2, '0');
    const month = String(date.getMonth() + 1).padStart(2, '0');
    const year = date.getFullYear();
    return `${day}.${month}.${year}`;
}

/**
 * Форматирование валюты
 */
function formatCurrency(amount) {
    return new Intl.NumberFormat('ru-RU', {
        style: 'currency',
        currency: 'RUB',
        minimumFractionDigits: 0,
        maximumFractionDigits: 2
    }).format(amount);
}

/**
 * Экранирование HTML
 */
function escapeHtml(text) {
    const map = {
        '&': '&amp;',
        '<': '&lt;',
        '>': '&gt;',
        '"': '&quot;',
        "'": '&#039;'
    };
    return text.replace(/[&<>"']/g, m => map[m]);
}

/**
 * Показ сообщения
 */
/**
 * Показать toast-уведомление
 */
function showMessage(message, type = 'info') {
    console.log(`💬 ${type.toUpperCase()}: ${message}`);
    
    // Удаляем предыдущие toast
    const existingToasts = document.querySelectorAll('.toast-notification');
    existingToasts.forEach(toast => toast.remove());
    
    // Создаем новый toast
    const toast = document.createElement('div');
    toast.className = `toast-notification toast-${type}`;
    toast.textContent = message;
    
    document.body.appendChild(toast);
    
    // Показываем с анимацией
    setTimeout(() => toast.classList.add('show'), 10);
    
    // Убираем через 3 секунды
    setTimeout(() => {
        toast.classList.remove('show');
        setTimeout(() => toast.remove(), 300);
    }, 3000);
}

/**
 * Инициализация настроек
 */
function initializeSettings() {
    console.log('⚙️ Инициализация настроек...');
    
    // Табы настроек
    const settingsTabs = document.querySelectorAll('.settings-tab');
    settingsTabs.forEach(tab => {
        tab.addEventListener('click', function() {
            const targetId = this.getAttribute('data-settings-tab');
            
            // Удаляем активный класс со всех табов
            settingsTabs.forEach(t => t.classList.remove('active'));
            document.querySelectorAll('.settings-content').forEach(tc => tc.classList.remove('active'));
            
            // Добавляем активный класс к выбранному табу
            this.classList.add('active');
            document.getElementById(targetId).classList.add('active');
            
            // Если открыли вкладку БД - загружаем список
            if (targetId === 'database-settings') {
                loadDatabaseList();
                updateBackupStatus();
            }
        });
    });
    
    // Кнопки добавления
    const addServiceBtn = document.getElementById('addServiceBtn');
    if (addServiceBtn) {
        addServiceBtn.addEventListener('click', addService);
    }
    
    const addIncomeSourceBtn = document.getElementById('addIncomeSourceBtn');
    if (addIncomeSourceBtn) {
        addIncomeSourceBtn.addEventListener('click', addIncomeSource);
    }
    
    const addExpenseCategoryBtn = document.getElementById('addExpenseCategoryBtn');
    if (addExpenseCategoryBtn) {
        addExpenseCategoryBtn.addEventListener('click', addExpenseCategory);
    }
}

/**
 * Заполнение списков настроек
 */
function populateSettingsLists(config) {
    if (!config) {
        console.warn('⚠️ Конфигурация не передана в populateSettingsLists');
        return;
    }
    
    console.log('📋 Заполнение списков настроек:', config);
    
    // Услуги
    if (config.services && Array.isArray(config.services)) {
        console.log(`  - Услуги: ${config.services.length} шт.`);
        renderServicesList(config.services);
    } else {
        console.warn('⚠️ Услуги не найдены в конфигурации');
    }
    
    // Источники доходов
    if (config.sources && Array.isArray(config.sources)) {
        console.log(`  - Источники: ${config.sources.length} шт.`);
        renderIncomeSourcesList(config.sources);
    } else {
        console.warn('⚠️ Источники не найдены в конфигурации');
    }
    
    // Категории расходов
    if (config.expense_categories && Array.isArray(config.expense_categories)) {
        console.log(`  - Категории расходов: ${config.expense_categories.length} шт.`);
        renderExpenseCategoriesList(config.expense_categories);
    } else {
        console.warn('⚠️ Категории расходов не найдены в конфигурации');
    }
    
    // Сбережения
    if (typeof pywebview !== 'undefined') {
        pywebview.api.get_savings_accounts().then(accounts => {
            console.log(`  - Счета сбережений: ${accounts.length} шт.`);
            renderSavingsAccountsList(accounts);
        });
    }
}

/**
 * Отрисовка списка услуг
 */
function renderServicesList(services) {
    const container = document.getElementById('servicesList');
    if (!container) {
        console.error('❌ Элемент servicesList не найден');
        return;
    }
    
    console.log(`🎨 Отрисовка списка услуг: ${services.length} записей`);
    
    container.innerHTML = '';
    
    if (services.length === 0) {
        container.innerHTML = '<p style="color: var(--color-text-muted); padding: var(--spacing-md);">Список пуст. Добавьте первую услугу.</p>';
        return;
    }
    
    services.forEach((service, index) => {
        const item = document.createElement('div');
        item.className = 'settings-item';
        item.draggable = true;
        item.setAttribute('data-index', index);
        item.innerHTML = `
            <svg class="settings-item-drag" width="20" height="20" viewBox="0 0 24 24" fill="none" xmlns="http://www.w3.org/2000/svg">
                <path d="M9 5H9.01M9 12H9.01M9 19H9.01M15 5H15.01M15 12H15.01M15 19H15.01" stroke="currentColor" stroke-width="3" stroke-linecap="round"/>
            </svg>
            <span class="settings-item-name">${escapeHtml(service)}</span>
            <div class="settings-item-actions">
                <button class="table-action-btn delete" onclick="deleteService(${index})">
                    <svg viewBox="0 0 24 24" fill="none" xmlns="http://www.w3.org/2000/svg">
                        <path d="M3 6H5H21M19 6V20C19 20.5304 18.7893 21.0391 18.4142 21.4142C18.0391 21.7893 17.5304 22 17 22H7C6.46957 22 5.96086 21.7893 5.58579 21.4142C5.21071 21.0391 5 20.5304 5 20V6M8 6V4C8 3.46957 8.21071 2.96086 8.58579 2.58579C8.96086 2.21071 9.46957 2 10 2H14C14.5304 2 15.0391 2.21071 15.4142 2.58579C15.7893 2.96086 16 3.46957 16 4V6" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/>
                    </svg>
                </button>
            </div>
        `;
        
        // Drag and drop
        item.addEventListener('dragstart', handleDragStart);
        item.addEventListener('dragover', handleDragOver);
        item.addEventListener('drop', function(e) { handleDrop(e, 'services', this); });
        item.addEventListener('dragend', handleDragEnd);
        
        container.appendChild(item);
    });
}

/**
 * Отрисовка списка источников доходов
 */
function renderIncomeSourcesList(sources) {
    const container = document.getElementById('incomeSourcesList');
    if (!container) {
        console.error('❌ Элемент incomeSourcesList не найден');
        return;
    }
    
    console.log(`🎨 Отрисовка списка источников: ${sources.length} записей`);
    
    container.innerHTML = '';
    
    if (sources.length === 0) {
        container.innerHTML = '<p style="color: var(--color-text-muted); padding: var(--spacing-md);">Список пуст. Добавьте первый источник.</p>';
        return;
    }
    
    sources.forEach((source, index) => {
        const sourceName = typeof source === 'string' ? source : source.name;
        const commission = typeof source === 'object' ? source.commission : 0;
        
        const item = document.createElement('div');
        item.className = 'settings-item';
        item.draggable = true;
        item.setAttribute('data-index', index);
        item.innerHTML = `
            <svg class="settings-item-drag" width="20" height="20" viewBox="0 0 24 24" fill="none" xmlns="http://www.w3.org/2000/svg">
                <path d="M9 5H9.01M9 12H9.01M9 19H9.01M15 5H15.01M15 12H15.01M15 19H15.01" stroke="currentColor" stroke-width="3" stroke-linecap="round"/>
            </svg>
            <span class="settings-item-name">${escapeHtml(sourceName)}</span>
            <span class="settings-item-commission">${commission}% комиссия</span>
            <div class="settings-item-actions">
                <button class="table-action-btn delete" onclick="deleteIncomeSource(${index})">
                    <svg viewBox="0 0 24 24" fill="none" xmlns="http://www.w3.org/2000/svg">
                        <path d="M3 6H5H21M19 6V20C19 20.5304 18.7893 21.0391 18.4142 21.4142C18.0391 21.7893 17.5304 22 17 22H7C6.46957 22 5.96086 21.7893 5.58579 21.4142C5.21071 21.0391 5 20.5304 5 20V6M8 6V4C8 3.46957 8.21071 2.96086 8.58579 2.58579C8.96086 2.21071 9.46957 2 10 2H14C14.5304 2 15.0391 2.21071 15.4142 2.58579C15.7893 2.96086 16 3.46957 16 4V6" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/>
                    </svg>
                </button>
            </div>
        `;
        
        // Drag and drop
        item.addEventListener('dragstart', handleDragStart);
        item.addEventListener('dragover', handleDragOver);
        item.addEventListener('drop', function(e) { handleDrop(e, 'sources', this); });
        item.addEventListener('dragend', handleDragEnd);
        
        container.appendChild(item);
    });
}

/**
 * Отрисовка списка категорий расходов
 */
function renderExpenseCategoriesList(categories) {
    const container = document.getElementById('expenseCategoriesList');
    if (!container) {
        console.error('❌ Элемент expenseCategoriesList не найден');
        return;
    }
    
    console.log(`🎨 Отрисовка списка категорий: ${categories.length} записей`);
    
    container.innerHTML = '';
    
    if (categories.length === 0) {
        container.innerHTML = '<p style="color: var(--color-text-muted); padding: var(--spacing-md);">Список пуст. Добавьте первую категорию.</p>';
        return;
    }
    
    categories.forEach((category, index) => {
        const item = document.createElement('div');
        item.className = 'settings-item';
        item.draggable = true;
        item.setAttribute('data-index', index);
        item.innerHTML = `
            <svg class="settings-item-drag" width="20" height="20" viewBox="0 0 24 24" fill="none" xmlns="http://www.w3.org/2000/svg">
                <path d="M9 5H9.01M9 12H9.01M9 19H9.01M15 5H15.01M15 12H15.01M15 19H15.01" stroke="currentColor" stroke-width="3" stroke-linecap="round"/>
            </svg>
            <span class="settings-item-name">${escapeHtml(category)}</span>
            <div class="settings-item-actions">
                <button class="table-action-btn delete" onclick="deleteExpenseCategory(${index})">
                    <svg viewBox="0 0 24 24" fill="none" xmlns="http://www.w3.org/2000/svg">
                        <path d="M3 6H5H21M19 6V20C19 20.5304 18.7893 21.0391 18.4142 21.4142C18.0391 21.7893 17.5304 22 17 22H7C6.46957 22 5.96086 21.7893 5.58579 21.4142C5.21071 21.0391 5 20.5304 5 20V6M8 6V4C8 3.46957 8.21071 2.96086 8.58579 2.58579C8.96086 2.21071 9.46957 2 10 2H14C14.5304 2 15.0391 2.21071 15.4142 2.58579C15.7893 2.96086 16 3.46957 16 4V6" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/>
                    </svg>
                </button>
            </div>
        `;
        
        // Drag and drop
        item.addEventListener('dragstart', handleDragStart);
        item.addEventListener('dragover', handleDragOver);
        item.addEventListener('drop', function(e) { handleDrop(e, 'categories', this); });
        item.addEventListener('dragend', handleDragEnd);
        
        container.appendChild(item);
    });
}

// Глобальные переменные для drag and drop
let draggedElement = null;

function handleDragStart(e) {
    draggedElement = this;
    this.classList.add('dragging');
    e.dataTransfer.effectAllowed = 'move';
}

function handleDragOver(e) {
    if (e.preventDefault) {
        e.preventDefault();
    }
    e.dataTransfer.dropEffect = 'move';
    return false;
}

function handleDrop(e, type, targetElement) {
    if (e.stopPropagation) {
        e.stopPropagation();
    }
    
    if (!targetElement) {
        targetElement = e.currentTarget;
    }
    
    if (draggedElement !== targetElement) {
        const fromIndex = parseInt(draggedElement.getAttribute('data-index'));
        const toIndex = parseInt(targetElement.getAttribute('data-index'));
        
        if (!isNaN(fromIndex) && !isNaN(toIndex)) {
            reorderItems(type, fromIndex, toIndex);
        }
    }
    
    return false;
}

function handleDragEnd(e) {
    this.classList.remove('dragging');
}

function reorderItems(type, fromIndex, toIndex) {
    if (typeof pywebview === 'undefined') {
        console.warn('⚠️ pywebview API недоступен');
        return;
    }
    
    pywebview.api.get_config().then(config => {
        let items;
        let updateMethod;
        
        if (type === 'services') {
            items = [...config.services];
            updateMethod = 'update_services';
        } else if (type === 'sources') {
            items = [...config.sources];
            updateMethod = 'update_income_sources';
        } else if (type === 'categories') {
            items = [...config.expense_categories];
            updateMethod = 'update_expense_categories';
        }
        
        // Перемещаем элемент
        const item = items.splice(fromIndex, 1)[0];
        items.splice(toIndex, 0, item);
        
        // Сохраняем
        pywebview.api[updateMethod](items).then(result => {
            if (result.success) {
                loadData(); // Перезагружаем все данные
            }
        });
    });
}

function addService() {
    const input = document.getElementById('newServiceInput');
    const value = input.value.trim();
    
    if (!value) {
        showMessage('Введите название услуги', 'error');
        return;
    }
    
    if (typeof pywebview === 'undefined') {
        console.warn('⚠️ pywebview API недоступен');
        return;
    }
    
    pywebview.api.get_config().then(config => {
        const services = [...config.services, value];
        
        pywebview.api.update_services(services).then(result => {
            if (result.success) {
                input.value = '';
                showMessage('Услуга добавлена', 'success');
                loadData();
            }
        });
    });
}

async function deleteService(index) {
    const confirmed = await showConfirmModal('Удаление услуги', 'Удалить эту услугу?');
    if (!confirmed) return;
    
    if (typeof pywebview === 'undefined') {
        console.warn('⚠️ pywebview API недоступен');
        return;
    }
    
    pywebview.api.get_config().then(config => {
        const services = [...config.services];
        services.splice(index, 1);
        
        pywebview.api.update_services(services).then(result => {
            if (result.success) {
                showMessage('Услуга удалена', 'success');
                loadData();
            }
        });
    });
}

// Делаем функции глобальными для onclick
window.deleteService = deleteService;

function addIncomeSource() {
    const nameInput = document.getElementById('newIncomeSourceInput');
    const commissionInput = document.getElementById('newIncomeSourceCommission');
    
    const name = nameInput.value.trim();
    const commission = parseFloat(commissionInput.value) || 0;
    
    if (!name) {
        showMessage('Введите название источника', 'error');
        return;
    }
    
    if (typeof pywebview === 'undefined') {
        console.warn('⚠️ pywebview API недоступен');
        return;
    }
    
    pywebview.api.get_config().then(config => {
        const sources = [...config.sources, { name, commission }];
        
        pywebview.api.update_income_sources(sources).then(result => {
            if (result.success) {
                nameInput.value = '';
                commissionInput.value = '';
                showMessage('Источник добавлен', 'success');
                loadData();
            }
        });
    });
}

async function deleteIncomeSource(index) {
    const confirmed = await showConfirmModal('Удаление источника', 'Удалить этот источник?');
    if (!confirmed) return;
    
    if (typeof pywebview === 'undefined') {
        console.warn('⚠️ pywebview API недоступен');
        return;
    }
    
    pywebview.api.get_config().then(config => {
        const sources = [...config.sources];
        sources.splice(index, 1);
        
        pywebview.api.update_income_sources(sources).then(result => {
            if (result.success) {
                showMessage('Источник удален', 'success');
                loadData();
            }
        });
    });
}

window.deleteIncomeSource = deleteIncomeSource;

function addExpenseCategory() {
    const input = document.getElementById('newExpenseCategoryInput');
    const value = input.value.trim();
    
    if (!value) {
        showMessage('Введите название категории', 'error');
        return;
    }
    
    if (typeof pywebview === 'undefined') {
        console.warn('⚠️ pywebview API недоступен');
        return;
    }
    
    pywebview.api.get_config().then(config => {
        const categories = [...config.expense_categories, value];
        
        pywebview.api.update_expense_categories(categories).then(result => {
            if (result.success) {
                input.value = '';
                showMessage('Категория добавлена', 'success');
                loadData();
            }
        });
    });
}

async function deleteExpenseCategory(index) {
    const confirmed = await showConfirmModal('Удаление категории расходов', 'Удалить эту категорию? Это также удалит столбец из таблицы расходов.');
    if (!confirmed) return;
    
    if (typeof pywebview === 'undefined') {
        console.warn('⚠️ pywebview API недоступен');
        return;
    }
    
    pywebview.api.get_config().then(config => {
        const categories = [...config.expense_categories];
        categories.splice(index, 1);
        
        pywebview.api.update_expense_categories(categories).then(result => {
            if (result.success) {
                showMessage('Категория удалена', 'success');
                loadData();
            }
        });
    });
}

window.deleteExpenseCategory = deleteExpenseCategory;

/**
 * Загрузка списка баз данных
 */
function loadDatabaseList() {
    if (typeof pywebview === 'undefined') return;
    
    pywebview.api.get_available_databases().then(databases => {
        const container = document.getElementById('databaseList');
        if (!container) return;
        
        container.innerHTML = '';
        
        databases.forEach(db => {
            const sizeMB = (db.size / 1024 / 1024).toFixed(2);
            const item = document.createElement('div');
            item.className = 'database-item' + (db.is_current ? ' active' : '');
            item.innerHTML = `
                <div class="database-info">
                    <div>
                        <strong>${db.year}</strong>
                        <span class="database-filename">${db.filename}</span>
                    </div>
                    <div style="font-size: 13px; color: var(--color-text-muted); margin-top: 4px;">
                        Изменено: ${db.modified} • Размер: ${sizeMB} МБ
                    </div>
                </div>
                ${db.is_current ? '<span class="badge success">Активна</span>' : 
                  `<button class="btn btn-secondary btn-sm" onclick="switchToDatabase('${db.year}')">Переключиться</button>`}
            `;
            container.appendChild(item);
        });
    });
}

function switchToDatabase(year) {
    if (typeof pywebview === 'undefined') return;
    
    pywebview.api.switch_database(year).then(result => {
        if (result.success) {
            showMessage(`Переключено на базу ${result.database}`, 'success');
            loadDatabaseList();
            loadData();
        } else {
            showMessage('Ошибка переключения: ' + result.error, 'error');
        }
    });
}

window.switchToDatabase = switchToDatabase;

/**
 * Показать модальное окно подтверждения
 */
function showConfirmModal(title, message) {
    return new Promise((resolve) => {
        const modal = document.getElementById('confirmModal');
        const titleEl = document.getElementById('confirmModalTitle');
        const messageEl = document.getElementById('confirmModalMessage');
        const okBtn = document.getElementById('confirmModalOk');
        const cancelBtn = document.getElementById('confirmModalCancel');
        
        if (!modal) {
            console.error('❌ Модальное окно не найдено');
            resolve(false);
            return;
        }
        
        titleEl.textContent = title || 'Подтверждение';
        messageEl.textContent = message || 'Вы уверены?';
        
        modal.classList.add('show');
        
        const handleOk = () => {
            modal.classList.remove('show');
            okBtn.removeEventListener('click', handleOk);
            cancelBtn.removeEventListener('click', handleCancel);
            resolve(true);
        };
        
        const handleCancel = () => {
            modal.classList.remove('show');
            okBtn.removeEventListener('click', handleOk);
            cancelBtn.removeEventListener('click', handleCancel);
            resolve(false);
        };
        
        okBtn.addEventListener('click', handleOk);
        cancelBtn.addEventListener('click', handleCancel);
        
        // Закрытие по клику на overlay
        modal.addEventListener('click', function(e) {
            if (e.target === modal) {
                handleCancel();
            }
        });
    });
}

/**
 * Редактирование дохода
 */
let editingIncomeId = null;
let editingExpenseId = null;

function editIncome(incomeId) {
    if (typeof pywebview === 'undefined') {
        console.warn('⚠️ pywebview API недоступен');
        return;
    }
    
    pywebview.api.get_income(parseInt(incomeId)).then(income => {
        if (!income) {
            showMessage('Запись не найдена', 'error');
            return;
        }
        
        console.log('📝 Загружены данные для редактирования:', income);
        
        // Сохраняем ID редактируемой записи
        editingIncomeId = income.id;
        
        // Заполняем форму
        document.getElementById('incomeDate').value = income.date;
        document.getElementById('incomeClient').value = income.client;
        document.getElementById('incomeType').value = income.type;
        document.getElementById('incomeService').value = income.service;
        document.getElementById('incomeSource').value = income.source;
        document.getElementById('incomeCost').value = income.cost;
        document.getElementById('incomeIncome').value = income.income;
        document.getElementById('incomeBonus').value = income.bonus || 0;
        
        // Меняем заголовок и кнопку
        const panelTitle = document.querySelector('#addIncomePanel h3');
        if (panelTitle) {
            panelTitle.textContent = 'Редактирование дохода';
        }
        
        const saveBtn = document.getElementById('saveIncomeBtn');
        if (saveBtn) {
            saveBtn.textContent = 'Сохранить изменения';
        }
        
        // Показываем панель
        const panel = document.getElementById('addIncomePanel');
        if (panel) {
            panel.classList.remove('hidden');
        }
        
        console.log('✅ Форма заполнена, режим редактирования активен');
    }).catch(err => {
        console.error('❌ Ошибка загрузки данных:', err);
        showMessage('Ошибка загрузки данных для редактирования', 'error');
    });
}

/**
 * Фильтрация доходов по выбранному периоду
 */
function filterIncomeData() {
    if (!window.cachedIncomeData) {
        console.warn('⚠️ Нет кэшированных данных');
        return;
    }
    
    const monthSelect = document.getElementById('incomeMonthSelect');
    const selectedMonth = monthSelect.value;
    
    let filteredData = window.cachedIncomeData;
    
    if (selectedMonth === 'custom') {
        // Кастомный диапазон
        const startDate = document.getElementById('incomeStartDate').value;
        const endDate = document.getElementById('incomeEndDate').value;
        
        if (startDate && endDate) {
            filteredData = window.cachedIncomeData.filter(item => {
                const itemDate = item.date; // Формат YYYY-MM-DD
                return itemDate >= startDate && itemDate <= endDate;
            });
            console.log(`📅 Фильтр по диапазону: ${startDate} - ${endDate}`);
            console.log(`Отфильтровано: ${filteredData.length} из ${window.cachedIncomeData.length}`);
        }
    } else if (selectedMonth !== 'all') {
        // Фильтрация по месяцу
        filteredData = window.cachedIncomeData.filter(item => {
            const itemDate = new Date(item.date);
            const itemMonth = itemDate.getMonth() + 1;
            return itemMonth === parseInt(selectedMonth);
        });
        console.log(`Отфильтровано: ${filteredData.length} из ${window.cachedIncomeData.length}`);
    }
    
    // Сохраняем отфильтрованные данные для экспорта
    window.filteredIncomeData = filteredData;
    
    renderIncomeTable(filteredData, false);
}

/**
 * Фильтрация расходов по выбранному периоду
 */
function filterExpenseData() {
    if (!window.cachedExpenseData) {
        console.warn('⚠️ Нет кэшированных данных');
        return;
    }
    
    const monthSelect = document.getElementById('expenseMonthSelect');
    const selectedMonth = monthSelect.value;
    
    let filteredData = window.cachedExpenseData;
    
    if (selectedMonth === 'custom') {
        // Кастомный диапазон
        const startDate = document.getElementById('expenseStartDate').value;
        const endDate = document.getElementById('expenseEndDate').value;
        
        if (startDate && endDate) {
            filteredData = window.cachedExpenseData.filter(item => {
                const itemDate = item.date;
                return itemDate >= startDate && itemDate <= endDate;
            });
            console.log(`📅 Фильтр по диапазону: ${startDate} - ${endDate}`);
            console.log(`Отфильтровано: ${filteredData.length} из ${window.cachedExpenseData.length}`);
        }
    } else if (selectedMonth !== 'all') {
        // Фильтрация по месяцу
        filteredData = window.cachedExpenseData.filter(item => {
            const itemDate = new Date(item.date);
            const itemMonth = itemDate.getMonth() + 1;
            return itemMonth === parseInt(selectedMonth);
        });
        console.log(`Отфильтровано: ${filteredData.length} из ${window.cachedExpenseData.length}`);
    }
    
    // Сохраняем отфильтрованные данные для экспорта
    window.filteredExpenseData = filteredData;
    
    // Добавляем сортировку отфильтрованных данных
    const sortedFilteredData = [...filteredData].sort((a, b) => {
        // Сортировка по дате (старые даты вверху)
        const dateA = new Date(a.date);
        const dateB = new Date(b.date);
            
        if (dateA.getTime() !== dateB.getTime()) {
            return dateB - dateA; // Новые даты сверху
        }
            
        // Если даты одинаковые - сортируем по времени создания (ID)
        return (b.id || 0) - (a.id || 0); // Новые записи сверху
    });
    
    renderExpenseTable(sortedFilteredData, false);
}

/**
 * Экспорт данных в Excel
 */
function exportToExcel() {
    console.log('📊 Начало экспорта в Excel...');
    
    if (typeof pywebview === 'undefined') {
        showMessage('API недоступен', 'error');
        return;
    }
    
    // Используем отфильтрованные данные если есть, иначе все данные
    const originalData = window.filteredIncomeData || window.cachedIncomeData || [];
    
    if (originalData.length === 0) {
        showMessage('Нет данных для экспорта', 'warning');
        return;
    }
    
    // Ключевое изменение: Сортируем данные для экспорта так же, как и для отображения
    const dataToExport = [...originalData].sort((a, b) => {
        // 1. Сортировка по дате
        const dateA = new Date(a.date);
        const dateB = new Date(b.date);
        
        if (dateA.getTime() !== dateB.getTime()) {
            return dateA - dateB; // Старые даты вверху
        }
        
        // 2. Если даты одинаковые - сортируем по времени создания (ID)
        return (a.id || 0) - (b.id || 0); // Старые записи вверху
    });
    
    // Формируем имя файла
    const now = new Date();
    const dateStr = now.toISOString().split('T')[0]; // YYYY-MM-DD
    const filename = `income_export_${dateStr}.xlsx`;
    
    console.log(`Экспорт ${dataToExport.length} записей в ${filename}...`);
    
    // Конвертируем в JSON строку
    const dataJson = JSON.stringify(dataToExport);
    
    pywebview.api.export_to_excel(dataJson, filename).then(result => {
        if (result.success) {
            showMessage(`Экспорт выполнен: ${filename}`, 'success');
            console.log(`✅ Файл сохранен: ${result.filepath}`);
        } else {
            showMessage('Ошибка экспорта: ' + result.error, 'error');
        }
    }).catch(err => {
        console.error('❌ Ошибка экспорта:', err);
        showMessage('Произошла ошибка при экспорте', 'error');
    });
}

/**
 * Переключение панели добавления расхода
 */
function toggleAddExpensePanel() {
    const panel = document.getElementById('addExpensePanel');
    if (!panel) return;
    
    const isHidden = panel.classList.contains('hidden');
    
    if (isHidden) {
        // Открываем панель
        const title = document.getElementById('expensePanelTitle');
        const saveBtn = document.getElementById('saveExpenseBtn');
        
        // Сбрасываем режим редактирования
        editingExpenseId = null;
        title.textContent = 'Добавить расход';
        saveBtn.textContent = 'Сохранить';
        
        // Устанавливаем текущую дату
        const today = new Date().toISOString().split('T')[0];
        const dateInput = document.getElementById('expenseDate');
        dateInput.value = today;
        
        // Добавляем обработчик Enter для поля даты
        dateInput.addEventListener('keypress', function(e) {
            if (e.key === 'Enter') {
                e.preventDefault();
                // Фокус на первое поле категории
                const firstInput = document.querySelector('.expense-category-input');
                if (firstInput) firstInput.focus();
            }
        });
        
        // Генерируем поля категорий
        generateExpenseCategoryFields();
        
        panel.classList.remove('hidden');
        console.log('📝 Открыта форма добавления расхода');
    } else {
        // Закрываем панель
        hideAddExpensePanel();
    }
}

function hideAddExpensePanel() {
    const panel = document.getElementById('addExpensePanel');
    if (panel) {
        panel.classList.add('hidden');
        document.getElementById('expenseDate').value = '';
        editingExpenseId = null;
    }
}

function generateExpenseCategoryFields() {
    const container = document.getElementById('expenseCategoriesForm');
    if (!container) return;
    
    if (typeof pywebview === 'undefined') {
        container.innerHTML = '<p>API недоступен</p>';
        return;
    }
    
    pywebview.api.get_config().then(config => {
        const categories = config.expense_categories || [];
        
        // Используем компактную сетку
        container.className = 'form-grid expense-compact';
        
        container.innerHTML = categories.map(category => `
            <div class="form-field">
                <label class="form-label" title="${category}">${category}</label>
                <input type="text" 
                       class="form-input expense-category-input" 
                       data-category="${category}" 
                       value="0" 
                       placeholder="0">
            </div>
        `).join('');
        
        // Добавляем обработчики для каждого поля
        document.querySelectorAll('.expense-category-input').forEach(input => {
            // Обработка Enter
            input.addEventListener('keypress', function(e) {
                if (e.key === 'Enter') {
                    e.preventDefault();
                    saveExpense();
                }
            });
            
            // Обработка математических выражений при потере фокуса
            input.addEventListener('blur', function() {
                const value = this.value.trim();
                if (value && value !== '0') {
                    const result = evaluateMathExpression(value);
                    if (result !== null) {
                        this.value = result;
                    }
                }
            });
        });
    });
}

/**
 * Вычисление математического выражения (поддержка +, -, *, /)
 */
function evaluateMathExpression(expr) {
    try {
        // Убираем пробелы
        expr = expr.replace(/\s/g, '');
        
        // Проверяем что содержит только цифры и операторы
        if (!/^[\d+\-*/().]+$/.test(expr)) {
            return null;
        }
        
        // Вычисляем выражение
        const result = Function('"use strict"; return (' + expr + ')')();
        
        // Проверяем что результат - число
        if (isNaN(result) || !isFinite(result)) {
            return null;
        }
        
        // Округляем до 2 знаков
        return Math.round(result * 100) / 100;
        
    } catch (e) {
        console.warn('Ошибка вычисления выражения:', expr, e);
        return null;
    }
}

function saveExpense() {
    console.log('💾 Сохранение расхода...');
    
    const date = document.getElementById('expenseDate').value;
    
    if (!date) {
        showMessage('Выберите дату', 'error');
        return;
    }
    
    // Собираем данные из полей категорий
    const categoryInputs = document.querySelectorAll('.expense-category-input');
    const categories = {};
    let hasNonZero = false;
    
    categoryInputs.forEach(input => {
        const category = input.getAttribute('data-category');
        const value = input.value.trim();
        
        // Вычисляем математическое выражение если есть
        let amount = 0;
        if (value && value !== '0') {
            const calculated = evaluateMathExpression(value);
            amount = calculated !== null ? calculated : (parseFloat(value) || 0);
        }
        
        categories[category] = amount;
        if (amount > 0) hasNonZero = true;
    });
    
    if (!hasNonZero) {
        showMessage('Введите хотя бы одну сумму', 'error');
        return;
    }
    
    if (typeof pywebview === 'undefined') {
        showMessage('API недоступен', 'error');
        return;
    }
    
    const categoriesJson = JSON.stringify(categories);
    
    if (editingExpenseId) {
        // Режим редактирования
        pywebview.api.update_expense(editingExpenseId, date, categoriesJson).then(result => {
            if (result.success) {
                showMessage('Изменения сохранены', 'success');
                hideAddExpensePanel();
                loadData();
            } else {
                showMessage('Ошибка обновления: ' + result.error, 'error');
            }
        });
    } else {
        // Режим добавления
        pywebview.api.add_or_update_expense(date, categoriesJson).then(result => {
            if (result.success) {
                showMessage('Расход добавлен', 'success');
                hideAddExpensePanel();
                loadData();
            } else {
                showMessage('Ошибка добавления: ' + result.error, 'error');
            }
        });
    }
}

function editExpense(expenseId) {
    if (typeof pywebview === 'undefined') return;
    
    pywebview.api.get_expense(parseInt(expenseId)).then(expense => {
        if (!expense) {
            showMessage('Запись не найдена', 'error');
            return;
        }
        
        editingExpenseId = expense.id;
        
        // Заполняем дату
        document.getElementById('expenseDate').value = expense.date;
        
        // Генерируем поля и заполняем значения
        pywebview.api.get_config().then(config => {
            const categories = config.expense_categories || [];
            const container = document.getElementById('expenseCategoriesForm');
            
            // Используем компактную сетку
            container.className = 'form-grid expense-compact';
            
            container.innerHTML = categories.map(category => `
                <div class="form-field">
                    <label class="form-label" title="${category}">${category}</label>
                    <input type="text" 
                           class="form-input expense-category-input" 
                           data-category="${category}" 
                           value="${expense[category] || 0}" 
                           placeholder="0">
                </div>
            `).join('');
            
            // Добавляем обработчики для каждого поля
            document.querySelectorAll('.expense-category-input').forEach(input => {
                // Обработка Enter
                input.addEventListener('keypress', function(e) {
                    if (e.key === 'Enter') {
                        e.preventDefault();
                        saveExpense();
                    }
                });
                
                // Обработка математических выражений
                input.addEventListener('blur', function() {
                    const value = this.value.trim();
                    if (value && value !== '0') {
                        const result = evaluateMathExpression(value);
                        if (result !== null) {
                            this.value = result;
                        }
                    }
                });
            });
            
            // Меняем заголовок
            document.getElementById('expensePanelTitle').textContent = 'Редактирование расхода';
            document.getElementById('saveExpenseBtn').textContent = 'Сохранить изменения';
            
            // Показываем панель
            document.getElementById('addExpensePanel').classList.remove('hidden');
        });
    });
}

window.editExpense = editExpense;

/**
 * ===============================
 * АНАЛИТИКА
 * ===============================
 */

// Глобальные переменные для фильтрованных данных аналитики
window.filteredAnalyticsIncome = [];
window.filteredAnalyticsExpense = [];

/**
 * Инициализация обработчиков для аналитики
 */
function initAnalytics() {
    // Обработчик изменения месяца
    const analyticsMonthSelect = document.getElementById('analyticsMonthSelect');
    if (analyticsMonthSelect) {
        analyticsMonthSelect.addEventListener('change', function() {
            const selectedMonth = this.value;
            const dateRangePanel = document.getElementById('analyticDateRangePanel');
            
            if (selectedMonth === 'custom') {
                dateRangePanel.classList.remove('hidden');
            } else {
                dateRangePanel.classList.add('hidden');
                filterAnalyticsData();
            }
        });
    }
    
    // Кнопки панели диапазона дат
    const applyBtn = document.getElementById('applyAnalyticsDateRangeBtn');
    const cancelBtn = document.getElementById('cancelAnalyticsDateRangeBtn');
    
    if (applyBtn) {
        applyBtn.addEventListener('click', filterAnalyticsData);
    }
    
    if (cancelBtn) {
        cancelBtn.addEventListener('click', function() {
            document.getElementById('analyticDateRangePanel').classList.add('hidden');
            document.getElementById('analyticsMonthSelect').value = 'all';
            filterAnalyticsData();
        });
    }
}

/**
 * Фильтрация данных аналитики
 */
function filterAnalyticsData() {
    if (!window.cachedIncomeData || !window.cachedExpenseData) {
        console.warn('⚠️ Нет данных для аналитики');
        return;
    }
    
    const monthSelect = document.getElementById('analyticsMonthSelect');
    const selectedMonth = monthSelect.value;
    
    let filteredIncome = window.cachedIncomeData;
    let filteredExpense = window.cachedExpenseData;
    
    if (selectedMonth === 'custom') {
        const startDate = document.getElementById('analyticsStartDate').value;
        const endDate = document.getElementById('analyticsEndDate').value;
        
        if (startDate && endDate) {
            filteredIncome = window.cachedIncomeData.filter(item => 
                item.date >= startDate && item.date <= endDate
            );
            filteredExpense = window.cachedExpenseData.filter(item => 
                item.date >= startDate && item.date <= endDate
            );
        }
    } else if (selectedMonth !== 'all') {
        filteredIncome = window.cachedIncomeData.filter(item => {
            const itemDate = new Date(item.date);
            return itemDate.getMonth() + 1 === parseInt(selectedMonth);
        });
        filteredExpense = window.cachedExpenseData.filter(item => {
            const itemDate = new Date(item.date);
            return itemDate.getMonth() + 1 === parseInt(selectedMonth);
        });
    }
    
    window.filteredAnalyticsIncome = filteredIncome;
    window.filteredAnalyticsExpense = filteredExpense;
    
    renderAnalytics(filteredIncome, filteredExpense);
}

/**
 * Отрисовка аналитики
 */
function renderAnalytics(incomeData, expenseData) {
    console.log('📊 Отрисовка аналитики');
    
    // Группируем доход по источникам
    const incomeBySource = {};
    let totalBonus = 0;
    
    incomeData.forEach(item => {
        const source = item.source || 'Other';
        const cost = item.cost || 0;
        const bonus = item.bonus || 0;
        
        if (!incomeBySource[source]) {
            incomeBySource[source] = 0;
        }
        incomeBySource[source] += cost;
        totalBonus += bonus;
    });
    
    // Расчет общего дохода
    const totalIncome = incomeData.reduce((sum, item) => sum + (item.cost || 0), 0);
    
    // Детализация расходов
    const totalCommission = incomeData.reduce((sum, item) => sum + (item.commission || 0), 0);
    const totalWithdraw = incomeData.reduce((sum, item) => sum + (item.withdraw || 0), 0);
    const totalTax = incomeData.reduce((sum, item) => sum + (item.tax || 0), 0);
    const tableExpenses = expenseData.reduce((sum, item) => sum + (item.total || 0), 0);
    
    const totalExpense = totalCommission + totalWithdraw + totalTax + tableExpenses;
    const netIncome = totalIncome + totalBonus - totalExpense;
    
    // Обновляем карточки
    document.getElementById('totalIncomeValue').textContent = formatCurrency(totalIncome + totalBonus);
    document.getElementById('totalExpenseValue').textContent = formatCurrency(totalExpense);
    document.getElementById('netIncomeValue').textContent = formatCurrency(netIncome);
    
    // Отрисовка водопадной диаграммы с детализацией по источникам
    renderWaterfallChart({
        incomeBySource: incomeBySource,
        bonus: totalBonus,
        commission: totalCommission,
        withdraw: totalWithdraw,
        tax: totalTax,
        expenses: tableExpenses,
        netIncome: netIncome
    });
    
    // Отрисовка детализации расходов
    renderExpenseBreakdown(incomeData, expenseData);
}

/**
 * Водопадная диаграмма
 */
let waterfallChartInstance = null;

function renderWaterfallChart(data) {
    if (typeof CanvasJS === 'undefined') {
        console.warn('⚠️ CanvasJS не загружен');
        document.getElementById('waterfallChart').innerHTML = '<p style="text-align: center; padding: 40px; color: #999;">Библиотека диаграмм не загружена</p>';
        return;
    }
    
    // Формируем точки данных динамически
    const dataPoints = [];
    
    // Получаем порядок источников из настроек
    const sources = window.appConfig?.sources || [];
    
    // Доходы по источникам в порядке из настроек (зеленые столбцы)
    if (data.incomeBySource) {
        sources.forEach(sourceConfig => {
            const sourceName = sourceConfig.name;
            const amount = data.incomeBySource[sourceName] || 0;
            
            if (amount > 0) {
                dataPoints.push({
                    label: sourceName,
                    y: amount,
                    color: "#2ecc71"
                });
            }
        });
        
        // Добавляем источники которых нет в настройках (на случай если были удалены)
        Object.entries(data.incomeBySource).forEach(([source, amount]) => {
            const existsInConfig = sources.some(s => s.name === source);
            if (!existsInConfig && amount > 0) {
                dataPoints.push({
                    label: source,
                    y: amount,
                    color: "#2ecc71"
                });
            }
        });
    }
    
    // Бонусы (зеленый столбец) - ПОСЛЕ всех источников
    if (data.bonus > 0) {
        dataPoints.push({
            label: "Бонусы",
            y: data.bonus,
            color: "#2ecc71"
        });
    }
    
    // Комиссии
    if (data.commission > 0) {
        dataPoints.push({
            label: "Комиссии",
            y: -data.commission,
            color: "#e74c3c"
        });
    }
    
    // Вывод
    if (data.withdraw > 0) {
        dataPoints.push({
            label: "Вывод",
            y: -data.withdraw,
            color: "#e74c3c"
        });
    }
    
    // Налог
    if (data.tax > 0) {
        dataPoints.push({
            label: "Налог",
            y: -data.tax,
            color: "#e74c3c"
        });
    }
    
    // Расходы
    if (data.expenses > 0) {
        dataPoints.push({
            label: "Расходы",
            y: -data.expenses,
            color: "#e74c3c"
        });
    }
    
    // Чистый доход
    dataPoints.push({
        label: "Чистый доход",
        isIntermediateSum: true,
        color: "#3498db"
    });
    
    const chart = new CanvasJS.Chart("waterfallChart", {
        animationEnabled: true,
        backgroundColor: "transparent",
        axisX: {
            labelFontSize: 14,
            labelFontFamily: "Montserrat, sans-serif",
            labelFontColor: "#666",
            lineThickness: 0,
            tickThickness: 0,
            labelAngle: 0
        },
        axisY: {
            labelFontSize: 13,
            labelFontFamily: "Montserrat, sans-serif",
            labelFontColor: "#666",
            gridThickness: 1,
            gridColor: "#e5e5e5",
            lineThickness: 0,
            tickThickness: 0,
            includeZero: true,
            suffix: " ₽",
            valueFormatString: "#,##0"
        },
        toolTip: {
            fontSize: 14,
            fontFamily: "Montserrat, sans-serif",
            cornerRadius: 5,
            borderThickness: 1,
            content: "{label}: {y} ₽"
        },
        data: [{
            type: "waterfall",
            indexLabel: "{y} ₽",
            indexLabelFontSize: 14,
            indexLabelFontWeight: "600",
            indexLabelFontFamily: "Montserrat, sans-serif",
            indexLabelFontColor: "#333",
            indexLabelPlacement: "outside",
            yValueFormatString: "#,##0",
            dataPoints: dataPoints
        }]
    });
    
    chart.render();
    
    // Сохраняем ссылку на chart для перерендера
    waterfallChartInstance = chart;
    
    // Принудительный перерендер после небольшой задержки
    setTimeout(() => {
        if (waterfallChartInstance) {
            waterfallChartInstance.render();
        }
    }, 100);
}

/**
 * Детализация расходов
 */
function renderExpenseBreakdown(incomeData, expenseData) {
    const container = document.getElementById('expenseBreakdownTable');
    
    // Собираем все расходы
    const breakdown = [];
    
    // Комиссии
    const totalCommission = incomeData.reduce((sum, item) => sum + (item.commission || 0), 0);
    if (totalCommission > 0) {
        breakdown.push({ category: 'Комиссии', amount: totalCommission });
    }
    
    // Налоги
    const totalTax = incomeData.reduce((sum, item) => sum + (item.tax || 0), 0);
    if (totalTax > 0) {
        breakdown.push({ category: 'Налоги', amount: totalTax });
    }
    
    // Вывод средств
    const totalWithdraw = incomeData.reduce((sum, item) => sum + (item.withdraw || 0), 0);
    if (totalWithdraw > 0) {
        breakdown.push({ category: 'Вывод средств', amount: totalWithdraw });
    }
    
    // Категории расходов из таблицы
    if (typeof pywebview !== 'undefined') {
        pywebview.api.get_config().then(config => {
            const categories = config.expense_categories || [];
            
            categories.forEach(category => {
                const total = expenseData.reduce((sum, item) => sum + (item[category] || 0), 0);
                if (total > 0) {
                    breakdown.push({ category: category, amount: total });
                }
            });
            
            // Сортируем по убыванию
            breakdown.sort((a, b) => b.amount - a.amount);
            
            // Рассчитываем общую сумму
            const grandTotal = breakdown.reduce((sum, item) => sum + item.amount, 0);
            
            // Отрисовываем плашки
            let html = '<div class="expense-breakdown-grid">';
            
            breakdown.forEach(item => {
                const percentage = grandTotal > 0 ? (item.amount / grandTotal * 100).toFixed(1) : 0;
                html += `
                    <div class="expense-breakdown-card">
                        <div class="expense-breakdown-card-info">
                            <div class="expense-breakdown-card-category">${item.category}</div>
                            <div class="expense-breakdown-card-percentage">${percentage}%</div>
                        </div>
                        <div class="expense-breakdown-card-amount">${formatCurrency(item.amount)}</div>
                    </div>
                `;
            });
            
            // Итоговая плашка
            html += `
                <div class="expense-breakdown-card expense-breakdown-total">
                    <div class="expense-breakdown-card-info">
                        <div class="expense-breakdown-card-category">Итого расходов</div>
                        <div class="expense-breakdown-card-percentage">100%</div>
                    </div>
                    <div class="expense-breakdown-card-amount">${formatCurrency(grandTotal)}</div>
                </div>
            `;
            
            html += '</div>';
            
            container.innerHTML = html;
        });
    }
}

// Инициализация при загрузке
/**
 * Загрузка настройки Debug режима
 */
function loadDebugSettings() {
    if (typeof pywebview === 'undefined') return;
    
    pywebview.api.get_debug_mode().then(debugMode => {
        document.getElementById('debugModeCheckbox').checked = debugMode;
    }).catch(err => {
        console.error('❌ Ошибка загрузки настройки debug:', err);
    });
}

/**
 * Загрузка настроек окна
 */
function loadWindowSettings() {
    if (typeof pywebview === 'undefined') return;
    
    pywebview.api.get_window_settings().then(settings => {
        document.getElementById('windowWidthInput').value = settings.width;
        document.getElementById('windowHeightInput').value = settings.height;
        document.getElementById('resizableCheckbox').checked = settings.resizable;
        document.getElementById('framelessCheckbox').checked = settings.frameless;
    }).catch(err => {
        console.error('❌ Ошибка загрузки настроек окна:', err);
    });
}

/**
 * Загрузка всех настроек внешнего вида
 */
function loadAppearanceSettings() {
    loadDebugSettings();
    loadWindowSettings();
}

/**
 * Сохранение настройки Debug режима
 */
function saveDebugMode() {
    if (typeof pywebview === 'undefined') {
        showMessage('API недоступен', 'error');
        return;
    }
    
    const debugEnabled = document.getElementById('debugModeCheckbox').checked;
    
    pywebview.api.save_debug_mode(debugEnabled).then(result => {
        if (result.success) {
            showMessage('Настройки сохранены. Перезапустите приложение для применения изменений.', 'success');
        } else {
            showMessage('Ошибка сохранения настроек', 'error');
        }
    }).catch(err => {
        console.error('❌ Ошибка сохранения debug режима:', err);
        showMessage('Ошибка сохранения настроек', 'error');
    });
}

/**
 * Сохранение всех настроек внешнего вида (debug + окно)
 */
function saveAppearanceSettings() {
    if (typeof pywebview === 'undefined') {
        showMessage('API недоступен', 'error');
        return;
    }
    
    // Сохраняем debug режим
    const debugEnabled = document.getElementById('debugModeCheckbox').checked;
    
    // Сохраняем настройки окна
    const windowSettings = {
        width: parseInt(document.getElementById('windowWidthInput').value) || 1500,
        height: parseInt(document.getElementById('windowHeightInput').value) || 874,
        resizable: document.getElementById('resizableCheckbox').checked,
        frameless: document.getElementById('framelessCheckbox').checked
    };
    
    // Валидация
    if (windowSettings.width < 800 || windowSettings.width > 3840) {
        showMessage('Ширина должна быть от 800 до 3840 пикселей', 'error');
        return;
    }
    
    if (windowSettings.height < 600 || windowSettings.height > 2160) {
        showMessage('Высота должна быть от 600 до 2160 пикселей', 'error');
        return;
    }
    
    // Сохраняем обе настройки
    Promise.all([
        pywebview.api.save_debug_mode(debugEnabled),
        pywebview.api.save_window_settings(windowSettings)
    ]).then(results => {
        const allSuccess = results.every(r => r.success);
        if (allSuccess) {
            showMessage('Все настройки сохранены. Перезапустите приложение для применения изменений.', 'success');
        } else {
            showMessage('Ошибка сохранения некоторых настроек', 'error');
        }
    }).catch(err => {
        console.error('❌ Ошибка сохранения настроек:', err);
        showMessage('Ошибка сохранения настроек', 'error');
    });
}

document.addEventListener('DOMContentLoaded', function() {
    // Кнопка сохранения debug режима
    const saveDebugBtn = document.getElementById('saveDebugModeBtn');
    if (saveDebugBtn) {
        saveDebugBtn.addEventListener('click', saveDebugMode);
    }
    
    // Кнопка сохранения всех настроек внешнего вида
    const saveAppearanceBtn = document.getElementById('saveAppearanceSettingsBtn');
    if (saveAppearanceBtn) {
        saveAppearanceBtn.addEventListener('click', saveAppearanceSettings);
    }
    
    // Загрузка настроек при переключении на вкладку "Внешний вид"
    const appearanceTab = document.querySelector('[data-settings-tab="appearance-settings"]');
    if (appearanceTab) {
        appearanceTab.addEventListener('click', function() {
            setTimeout(() => loadAppearanceSettings(), 100);
        });
    }
});

/**
 * Создание резервной копии
 */
async function createBackup() {
    if (typeof pywebview === 'undefined') {
        showMessage('API недоступен', 'error');
        return;
    }
    
    const confirmed = await showConfirmModal(
        'Создание резервной копии',
        'Создать резервную копию текущей базы данных? Предыдущая резервная копия будет перезаписана.'
    );
    
    if (!confirmed) return;
    
    pywebview.api.create_backup().then(result => {
        if (result.success) {
            const sizeMB = (result.size / 1024 / 1024).toFixed(2);
            showMessage(`Резервная копия создана (${sizeMB} МБ)`, 'success');
            updateBackupStatus();
        } else {
            showMessage('Ошибка создания резервной копии: ' + result.error, 'error');
        }
    });
}

/**
 * Восстановление из резервной копии
 */
async function restoreBackup() {
    if (typeof pywebview === 'undefined') {
        showMessage('API недоступен', 'error');
        return;
    }
    
    const confirmed = await showConfirmModal(
        'Восстановление из копии',
        'Восстановить базу данных из резервной копии? Текущие данные будут заменены!'
    );
    
    if (!confirmed) return;
    
    pywebview.api.restore_backup().then(result => {
        if (result.success) {
            showMessage('База данных успешно восстановлена', 'success');
            loadData(); // Перезагружаем данные
        } else {
            showMessage('Ошибка восстановления: ' + result.error, 'error');
        }
    });
}

/**
 * Обновление статуса резервной копии
 */
function updateBackupStatus() {
    if (typeof pywebview === 'undefined') return;
    
    const statusElement = document.getElementById('backupStatus');
    if (!statusElement) return;
    
    pywebview.api.get_backup_info().then(info => {
        if (info.exists) {
            const sizeMB = (info.size / 1024 / 1024).toFixed(2);
            statusElement.textContent = `Последняя копия: ${info.modified} (${sizeMB} МБ)`;
        } else {
            statusElement.textContent = 'Резервная копия отсутствует';
        }
    });
}

document.addEventListener('DOMContentLoaded', function() {
    initAnalytics();
    
    // Переключение типа цвета для сбережений
    const colorTypeSelect = document.getElementById('newSavingsColorType');
    const gradientSelect = document.getElementById('newSavingsGradient');
    const solidColorInput = document.getElementById('newSavingsSolidColor');
    const customGradientInputs = document.getElementById('customGradientInputs');
    
    if (colorTypeSelect) {
        colorTypeSelect.addEventListener('change', function() {
            const type = this.value;
            
            // Скрываем все
            gradientSelect.style.display = 'none';
            solidColorInput.style.display = 'none';
            customGradientInputs.style.display = 'none';
            
            // Показываем нужное
            if (type === 'preset') {
                gradientSelect.style.display = 'block';
            } else if (type === 'solid') {
                solidColorInput.style.display = 'block';
            } else if (type === 'custom') {
                customGradientInputs.style.display = 'flex';
            }
        });
    }
});
