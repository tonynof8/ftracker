/**
 * Модуль самозанятости
 */

let selfEmployedLimit = 2400000;
let selfEmployedUrl = 'https://lknpd.nalog.ru/';

/**
 * Загрузка настроек самозанятости
 */
function loadSelfEmployedSettings() {
    if (typeof pywebview === 'undefined') return;
    
    pywebview.api.get_config().then(config => {
        selfEmployedLimit = config.self_employed_limit || 2400000;
        selfEmployedUrl = config.self_employed_url || 'https://lknpd.nalog.ru/';
        
        document.getElementById('selfEmployedLimitInput').value = selfEmployedLimit;
        document.getElementById('selfEmployedUrlInput').value = selfEmployedUrl;
        
        // Обновляем текст лимита справа от заголовка
        document.getElementById('selfemployedLimitText').textContent = 
            `Лимит: ${formatCurrency(selfEmployedLimit)}`;
    });
}

/**
 * Сохранение лимита самозанятого
 */
function saveSelfEmployedLimit() {
    const limit = parseFloat(document.getElementById('selfEmployedLimitInput').value);
    
    if (isNaN(limit) || limit <= 0) {
        showMessage('Введите корректный лимит', 'error');
        return;
    }
    
    if (typeof pywebview === 'undefined') {
        showMessage('API недоступен', 'error');
        return;
    }
    
    pywebview.api.save_self_employed_limit(limit).then(result => {
        if (result.success) {
            selfEmployedLimit = limit;
            showMessage('Лимит сохранен', 'success');
            document.getElementById('selfemployedLimitText').textContent = 
                `Лимит: ${formatCurrency(limit)}`;
            loadSelfEmployedData();
        } else {
            showMessage('Ошибка сохранения', 'error');
        }
    });
}

/**
 * Сохранение ссылки на личный кабинет
 */
function saveSelfEmployedUrl() {
    const url = document.getElementById('selfEmployedUrlInput').value.trim();
    
    if (!url) {
        showMessage('Введите ссылку', 'error');
        return;
    }
    
    if (typeof pywebview === 'undefined') {
        showMessage('API недоступен', 'error');
        return;
    }
    
    pywebview.api.save_self_employed_url(url).then(result => {
        if (result.success) {
            selfEmployedUrl = url;
            showMessage('Ссылка сохранена', 'success');
        } else {
            showMessage('Ошибка сохранения', 'error');
        }
    });
}

/**
 * Загрузка и расчет данных самозанятости
 */
function loadSelfEmployedData() {
    if (typeof pywebview === 'undefined') return;
    
    // Получаем все доходы за текущий год
    pywebview.api.load_income_data().then(data => {
        calculateSelfEmployedStats(data);
    }).catch(err => {
        console.error('❌ Ошибка загрузки данных самозанятости:', err);
    });
}

/**
 * Расчет статистики самозанятости
 */
function calculateSelfEmployedStats(incomeData) {
    const currentYear = new Date().getFullYear();
    const monthlyData = {};
    
    // Инициализируем месяцы
    for (let i = 0; i < 12; i++) {
        const monthKey = `${currentYear}-${String(i + 1).padStart(2, '0')}`;
        monthlyData[monthKey] = { income: 0, tax: 0, receipts: 0 };
    }
    
    // Суммируем данные по месяцам ТОЛЬКО для записей с чеком (receipt = 1)
    incomeData.forEach(item => {
        // Учитываем только записи с пробитым чеком
        if (item.receipt !== 1) {
            return;
        }
        
        const date = new Date(item.date);
        if (date.getFullYear() === currentYear) {
            const monthKey = `${currentYear}-${String(date.getMonth() + 1).padStart(2, '0')}`;
            
            if (monthlyData[monthKey]) {
                // Заработано за год = сумма столбца "Стоимость" (только с чеками)
                monthlyData[monthKey].income += item.cost || 0;
                monthlyData[monthKey].tax += item.tax || 0;
                monthlyData[monthKey].receipts += 1;
            }
        }
    });
    
    // Рассчитываем итоги
    let totalEarned = 0;
    let monthsWithIncome = 0;
    
    Object.values(monthlyData).forEach(month => {
        totalEarned += month.income;
        if (month.income > 0) {
            monthsWithIncome++;
        }
    });
    
    const remaining = selfEmployedLimit - totalEarned;
    const average = monthsWithIncome > 0 ? totalEarned / monthsWithIncome : 0;
    
    // План на месяц
    const currentMonth = new Date().getMonth() + 1; // 1-12
    const remainingMonths = 12 - currentMonth + 1; // Текущий + оставшиеся
    
    let plan;
    
    // Если январь (месяц = 1), то план всегда 200000
    if (currentMonth === 1) {
        // Вариант 1: Фиксированный план на январь
        plan = selfEmployedLimit / 12; // = 200000
        
        // Или вариант 2: С учетом уже заработанного в январе
        // const earnedThisMonth = monthlyData[`${currentYear}-01`].income || 0;
        // plan = (selfEmployedLimit / 12) - earnedThisMonth;
    } else {
        // Для других месяцев: распределяем оставшийся лимит
        plan = remainingMonths > 0 ? 
            remaining / remainingMonths : 
            remaining;
    }
    
    // Обновляем UI
    document.getElementById('selfemployedEarned').textContent = formatCurrency(totalEarned);
    document.getElementById('selfemployedRemaining').textContent = formatCurrency(remaining);
    document.getElementById('selfemployedAverage').textContent = formatCurrency(average);
    document.getElementById('selfemployedPlan').textContent = formatCurrency(plan);
    
    // Отрисовываем диаграмму
    renderSelfEmployedChart(monthlyData);
}

/**
 * Отрисовка диаграммы по месяцам
 */
function renderSelfEmployedChart(monthlyData) {
    const months = ['Январь', 'Февраль', 'Март', 'Апрель', 'Май', 'Июнь',
                    'Июль', 'Август', 'Сентябрь', 'Октябрь', 'Ноябрь', 'Декабрь'];
    
    const currentYear = new Date().getFullYear();
    
    // Подготовка данных для диаграммы - ВСЕ 12 месяцев
    const incomeDataPoints = [];
    const taxDataPoints = [];
    
    months.forEach((monthName, index) => {
        const monthKey = `${currentYear}-${String(index + 1).padStart(2, '0')}`;
        const data = monthlyData[monthKey] || { income: 0, tax: 0, receipts: 0 };
        
        // Чистый доход (зелёный, нижняя часть)
        incomeDataPoints.push({
            label: monthName,
            y: data.income - data.tax,
            totalIncome: data.income,
            tax: data.tax,
            receipts: data.receipts
        });
        
        // Налог (красный, верхняя часть)
        taxDataPoints.push({
            label: monthName,
            y: data.tax,
            totalIncome: data.income,
            tax: data.tax,
            receipts: data.receipts
        });
    });
    
    // Создание диаграммы
    const chart = new CanvasJS.Chart("selfemployedChartContainer", {
        animationEnabled: true,
        backgroundColor: "transparent",
        axisX: {
            labelFontSize: 14,
            labelFontFamily: "Montserrat, sans-serif",
            labelFontColor: "#666",
            lineThickness: 0,
            tickThickness: 0,
            labelAngle: -45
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
            shared: true,
            contentFormatter: function(e) {
                if (!e.entries || e.entries.length === 0) return "";
                
                const dataPoint = e.entries[0].dataPoint;
                
                // Показываем tooltip только если есть доход
                if (dataPoint.totalIncome === 0) return "";
                
                return `Доход: ${formatCurrency(dataPoint.totalIncome)}<br/>Налог: ${formatCurrency(dataPoint.tax)}<br/>Чеков: ${dataPoint.receipts}`;
            }
        },
        data: [{
            type: "stackedColumn",
            color: "#10b981",
            indexLabelFormatter: function(e) {
                // Показываем полный доход только если он > 0
                return e.dataPoint.totalIncome > 0 ? e.dataPoint.totalIncome + " ₽" : "";
            },
            indexLabelFontSize: 14,
            indexLabelFontWeight: "600",
            indexLabelFontFamily: "Montserrat, sans-serif",
            indexLabelFontColor: "#ffffff",
            indexLabelPlacement: "inside",
            dataPoints: incomeDataPoints
        }, {
            type: "stackedColumn",
            color: "#ef4444",
            dataPoints: taxDataPoints
        }]
    });
    
    chart.render();
}

/**
 * Инициализация
 */
document.addEventListener('DOMContentLoaded', function() {
    // Загрузка настроек при старте
    loadSelfEmployedSettings();
    
    // Кнопка сохранения лимита
    const saveLimitBtn = document.getElementById('saveSelfEmployedLimitBtn');
    if (saveLimitBtn) {
        saveLimitBtn.addEventListener('click', saveSelfEmployedLimit);
    }
    
    // Кнопка сохранения ссылки
    const saveUrlBtn = document.getElementById('saveSelfEmployedUrlBtn');
    if (saveUrlBtn) {
        saveUrlBtn.addEventListener('click', saveSelfEmployedUrl);
    }
    
    // Загрузка данных при открытии вкладки
    const selfemployedTab = document.querySelector('[data-tab="selfemployed-tab"]');
    if (selfemployedTab) {
        selfemployedTab.addEventListener('click', function() {
            setTimeout(() => {
                loadSelfEmployedSettings();
                loadSelfEmployedData();
            }, 100);
        });
    }
    
    // Загрузка настроек при переключении на вкладку настроек
    const settingsTab = document.querySelector('[data-tab="settings-tab"]');
    if (settingsTab) {
        const originalHandler = settingsTab.onclick;
        settingsTab.addEventListener('click', function() {
            setTimeout(() => loadSelfEmployedSettings(), 100);
        });
    }
});
