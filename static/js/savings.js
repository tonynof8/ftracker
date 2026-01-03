/**
 * ===============================
 * СБЕРЕЖЕНИЯ
 * ===============================
 */

// Курсы валют (динамические, загружаются из конфига)
let USD_RATE = 95.0;
let USDT_RATE = 95.0;

/**
 * Загрузка курсов валют
 */
function loadExchangeRates() {
    if (typeof pywebview === 'undefined') return;
    
    pywebview.api.get_exchange_rates().then(rates => {
        USD_RATE = rates.usd || 95.0;
        USDT_RATE = rates.usdt || 95.0;
        console.log(`💱 Курсы загружены: USD=${USD_RATE}, USDT=${USDT_RATE}`);
    });
}

/**
 * Загрузка и отрисовка сбережений
 */
function loadSavings() {
    if (typeof pywebview === 'undefined') {
        console.warn('⚠️ pywebview API недоступен');
        return;
    }
    
    pywebview.api.get_savings_accounts().then(accounts => {
        renderSavingsCards(accounts);
        updateSavingsTime();
    }).catch(err => {
        console.error('❌ Ошибка загрузки сбережений:', err);
    });
}

/**
 * Отрисовка карточек сбережений
 */
function renderSavingsCards(accounts) {
    const container = document.getElementById('savingsGrid');
    if (!container) return;
    
    if (!accounts || accounts.length === 0) {
        container.innerHTML = `
            <div class="empty-state" style="grid-column: 1 / -1;">
                <p>Нет сбережений</p>
                <p class="empty-hint">Добавьте счета в разделе Настройки</p>
            </div>
        `;
        updateTotals(accounts);
        return;
    }
    
    container.innerHTML = accounts.map(account => {
        const gradient = account.gradient || 'purple';
        let styleAttr = '';
        let dataGradient = gradient;
        
        // Проверяем тип градиента
        if (gradient.startsWith('solid:')) {
            // Одиночный цвет
            const color = gradient.substring(6);
            styleAttr = `style="background: ${color};"`;
            dataGradient = 'custom';
        } else if (gradient.startsWith('custom:')) {
            // Кастомный градиент
            const parts = gradient.substring(7).split(',');
            const direction = parts[0];
            const color1 = parts[1];
            const color2 = parts[2];
            styleAttr = `style="background: linear-gradient(${direction}, ${color1}, ${color2});"`;
            dataGradient = 'custom';
        }
        
        return `
        <div class="savings-card" data-gradient="${dataGradient}" data-id="${account.id}" ${styleAttr}>
            <div class="savings-card-header">
                <h3 class="savings-card-title">${account.name}</h3>
                <span class="savings-card-tag">${account.tag}</span>
            </div>
            <div class="savings-card-amount" 
                 data-account-id="${account.id}" 
                 data-currency="${account.currency}"
                 data-amount="${account.amount}">
                ${formatSavingsAmount(account.amount, account.currency)}
            </div>
        </div>
        `;
    }).join('');
    
    // Добавляем обработчики клика для редактирования
    document.querySelectorAll('.savings-card-amount').forEach(element => {
        element.addEventListener('click', function() {
            startInlineEdit(this);
        });
    });
    
    updateTotals(accounts);
}

/**
 * Начать inline-редактирование
 */
function startInlineEdit(element) {
    if (element.classList.contains('editing')) return;
    
    const accountId = element.getAttribute('data-account-id');
    const currency = element.getAttribute('data-currency');
    const currentAmount = parseFloat(element.getAttribute('data-amount')) || 0;
    
    // Добавляем класс редактирования
    element.classList.add('editing');
    
    // Создаем поле ввода
    const symbols = {
        'RUB': '₽',
        'USD': '$',
        'USDT': '₮'
    };
    
    element.innerHTML = `
        <input type="number" 
               class="savings-amount-input" 
               value="${currentAmount.toFixed(2)}" 
               step="0.01"
               data-account-id="${accountId}">
    `;
    
    const input = element.querySelector('.savings-amount-input');
    input.focus();
    input.select();
    
    // Обработчик Enter - сохранить
    input.addEventListener('keydown', function(e) {
        if (e.key === 'Enter') {
            e.preventDefault();
            saveInlineEdit(element, accountId, currency);
        } else if (e.key === 'Escape') {
            e.preventDefault();
            cancelInlineEdit(element, currentAmount, currency);
        }
    });
    
    // Обработчик потери фокуса - сохранить
    input.addEventListener('blur', function() {
        setTimeout(() => {
            if (element.classList.contains('editing')) {
                saveInlineEdit(element, accountId, currency);
            }
        }, 100);
    });
}

/**
 * Сохранить изменения
 */
function saveInlineEdit(element, accountId, currency) {
    const input = element.querySelector('.savings-amount-input');
    const newAmount = parseFloat(input.value);
    
    if (isNaN(newAmount)) {
        showMessage('Введите корректную сумму', 'error');
        const currentAmount = parseFloat(element.getAttribute('data-amount'));
        cancelInlineEdit(element, currentAmount, currency);
        return;
    }
    
    if (typeof pywebview === 'undefined') {
        showMessage('API недоступен', 'error');
        return;
    }
    
    pywebview.api.update_savings_amount(accountId, newAmount).then(result => {
        if (result.success) {
            element.classList.remove('editing');
            element.setAttribute('data-amount', newAmount);
            element.innerHTML = formatSavingsAmount(newAmount, currency);
            showMessage('Сумма обновлена', 'success');
            
            // Обновляем итоги
            pywebview.api.get_savings_accounts().then(accounts => {
                updateTotals(accounts);
                updateSavingsTime();
            });
        } else {
            showMessage('Ошибка обновления: ' + result.error, 'error');
            const currentAmount = parseFloat(element.getAttribute('data-amount'));
            cancelInlineEdit(element, currentAmount, currency);
        }
    });
}

/**
 * Отменить редактирование
 */
function cancelInlineEdit(element, amount, currency) {
    element.classList.remove('editing');
    element.innerHTML = formatSavingsAmount(amount, currency);
}

/**
 * Форматирование суммы с валютой
 */
function formatSavingsAmount(amount, currency) {
    const formatted = new Intl.NumberFormat('ru-RU', {
        minimumFractionDigits: 2,
        maximumFractionDigits: 2
    }).format(amount);
    
    const symbols = {
        'RUB': '₽',
        'USD': '$',
        'USDT': '₮'
    };
    
    return `${formatted} ${symbols[currency] || currency}`;
}

/**
 * Обновление итогов
 */
function updateTotals(accounts) {
    if (!accounts) accounts = [];
    
    let totalRub = 0;
    
    accounts.forEach(account => {
        const commission = account.commission || 0;
        const amountAfterCommission = account.amount * (1 - commission / 100);
        
        if (account.currency === 'RUB') {
            totalRub += amountAfterCommission;
        } else if (account.currency === 'USD') {
            totalRub += amountAfterCommission * USD_RATE;
        } else if (account.currency === 'USDT') {
            totalRub += amountAfterCommission * USDT_RATE;
        }
    });
    
    const totalUsd = totalRub / USD_RATE;
    
    document.getElementById('savingsTotalRub').textContent = formatSavingsAmount(totalRub, 'RUB');
    document.getElementById('savingsTotalUsd').textContent = formatSavingsAmount(totalUsd, 'USD');
}

/**
 * Обновление времени последнего обновления
 */
function updateSavingsTime() {
    const now = new Date();
    const timeString = now.toLocaleString('ru-RU', {
        day: '2-digit',
        month: '2-digit',
        year: 'numeric',
        hour: '2-digit',
        minute: '2-digit'
    });
    
    const timeElement = document.getElementById('savingsUpdatedTime');
    if (timeElement) {
        timeElement.textContent = `Обновлено: ${timeString}`;
    }
}

/**
 * Загрузка списка счетов в настройках
 */
function loadSavingsAccountsList() {
    if (typeof pywebview === 'undefined') return;
    
    pywebview.api.get_savings_accounts().then(accounts => {
        renderSavingsAccountsList(accounts);
    }).catch(err => {
        console.error('❌ Ошибка загрузки списка счетов:', err);
    });
}

/**
 * Отрисовка списка счетов в настройках
 */
function renderSavingsAccountsList(accounts) {
    const container = document.getElementById('savingsAccountsList');
    if (!container) return;
    
    if (!accounts || accounts.length === 0) {
        container.innerHTML = '<p style="color: var(--color-text-secondary); text-align: center; padding: 20px;">Нет счетов</p>';
        return;
    }
    
    container.innerHTML = accounts.map((account, index) => `
        <div class="settings-list-item" draggable="true" data-id="${account.id}">
            <div class="drag-handle">
                <svg viewBox="0 0 24 24" fill="none" xmlns="http://www.w3.org/2000/svg">
                    <path d="M9 5H9.01M9 12H9.01M9 19H9.01M15 5H15.01M15 12H15.01M15 19H15.01" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/>
                </svg>
            </div>
            <span class="settings-list-item-text">
                ${account.name} <span style="color: var(--color-text-secondary);">(${account.tag}, ${account.currency}, ${account.gradient || 'default'}${account.commission > 0 ? `, -${account.commission}%` : ''})</span>
            </span>
            <button class="table-action-btn delete" onclick="deleteSavingsAccount('${account.id}')" title="Удалить">
                <svg viewBox="0 0 24 24" fill="none" xmlns="http://www.w3.org/2000/svg">
                    <path d="M3 6H5H21M19 6V20C19 20.5304 18.7893 21.0391 18.4142 21.4142C18.0391 21.7893 17.5304 22 17 22H7C6.46957 22 5.96086 21.7893 5.58579 21.4142C5.21071 21.0391 5 20.5304 5 20V6M8 6V4C8 3.46957 8.21071 2.96086 8.58579 2.58579C8.96086 2.21071 9.46957 2 10 2H14C14.5304 2 15.0391 2.21071 15.4142 2.58579C15.7893 2.96086 16 3.46957 16 4V6" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/>
                </svg>
            </button>
        </div>
    `).join('');
    
    // Инициализируем drag and drop для изменения порядка
    initSavingsDragAndDrop();
}

/**
 * Добавление нового счета
 */
function addSavingsAccount() {
    const name = document.getElementById('newSavingsName').value.trim();
    const tag = document.getElementById('newSavingsTag').value.trim();
    const currency = document.getElementById('newSavingsCurrency').value;
    const commission = parseFloat(document.getElementById('newSavingsCommission').value) || 0;
    
    // Определяем тип цвета
    const colorType = document.getElementById('newSavingsColorType').value;
    let gradient;
    
    if (colorType === 'preset') {
        gradient = document.getElementById('newSavingsGradient').value;
    } else if (colorType === 'solid') {
        const color = document.getElementById('newSavingsSolidColor').value;
        gradient = `solid:${color}`;
    } else if (colorType === 'custom') {
        const color1 = document.getElementById('newSavingsGradientColor1').value;
        const color2 = document.getElementById('newSavingsGradientColor2').value;
        const direction = document.getElementById('newSavingsGradientDirection').value;
        gradient = `custom:${direction},${color1},${color2}`;
    }
    
    if (!name || !tag) {
        showMessage('Заполните все поля', 'error');
        return;
    }
    
    if (commission < 0 || commission > 100) {
        showMessage('Комиссия должна быть от 0 до 100%', 'error');
        return;
    }
    
    if (typeof pywebview === 'undefined') {
        showMessage('API недоступен', 'error');
        return;
    }
    
    pywebview.api.add_savings_account(name, tag, currency, gradient, commission).then(result => {
        if (result.success) {
            showMessage('Счет добавлен', 'success');
            document.getElementById('newSavingsName').value = '';
            document.getElementById('newSavingsTag').value = '';
            document.getElementById('newSavingsCurrency').value = 'RUB';
            document.getElementById('newSavingsColorType').value = 'preset';
            document.getElementById('newSavingsGradient').value = 'purple';
            document.getElementById('newSavingsCommission').value = '0';
            
            // Сброс кастомных полей
            document.getElementById('newSavingsSolidColor').value = '#6366f1';
            document.getElementById('newSavingsGradientColor1').value = '#6366f1';
            document.getElementById('newSavingsGradientColor2').value = '#8b5cf6';
            document.getElementById('newSavingsGradientDirection').value = '135deg';
            
            // Показываем пресеты
            document.getElementById('newSavingsGradient').style.display = 'block';
            document.getElementById('newSavingsSolidColor').style.display = 'none';
            document.getElementById('customGradientInputs').style.display = 'none';
            
            // Обновляем список
            pywebview.api.get_savings_accounts().then(accounts => {
                renderSavingsAccountsList(accounts);
            });
        } else {
            showMessage('Ошибка добавления', 'error');
        }
    });
}

/**
 * Удаление счета
 */
async function deleteSavingsAccount(accountId) {
    const confirmed = await showConfirmModal('Удаление записи', 'Удалить данную запись?');
    if (!confirmed) return;
    
    if (typeof pywebview === 'undefined') {
        showMessage('API недоступен', 'error');
        return;
    }
    
    pywebview.api.delete_savings_account(accountId).then(result => {
        if (result.success) {
            showMessage('Счет удален', 'success');
            pywebview.api.get_savings_accounts().then(accounts => {
                renderSavingsAccountsList(accounts);
                loadSavings();
            });
        } else {
            showMessage('Ошибка удаления', 'error');
        }
    });
}

// Делаем функцию глобальной для onclick
window.deleteSavingsAccount = deleteSavingsAccount;

/**
 * Drag and Drop для изменения порядка
 */
function initSavingsDragAndDrop() {
    const container = document.getElementById('savingsAccountsList');
    if (!container) return;
    
    let draggedElement = null;
    
    container.querySelectorAll('.settings-list-item').forEach(item => {
        item.addEventListener('dragstart', function(e) {
            draggedElement = this;
            this.style.opacity = '0.5';
        });
        
        item.addEventListener('dragend', function(e) {
            this.style.opacity = '';
            
            // Собираем новый порядок ID
            const accountIds = Array.from(container.querySelectorAll('.settings-list-item'))
                .map(el => el.getAttribute('data-id'));
            
            // Сохраняем новый порядок
            if (typeof pywebview !== 'undefined') {
                pywebview.api.reorder_savings_accounts(JSON.stringify(accountIds)).then(() => {
                    loadSavings();
                });
            }
        });
        
        item.addEventListener('dragover', function(e) {
            e.preventDefault();
            if (this === draggedElement) return;
            
            const rect = this.getBoundingClientRect();
            const next = (e.clientY - rect.top) / (rect.bottom - rect.top) > 0.5;
            container.insertBefore(draggedElement, next ? this.nextSibling : this);
        });
    });
}

/**
 * Загрузка курсов в поля настроек
 */
function loadExchangeRatesUI() {
    if (typeof pywebview === 'undefined') return;
    
    pywebview.api.get_exchange_rates().then(rates => {
        document.getElementById('usdRateInput').value = rates.usd.toFixed(2);
        USD_RATE = rates.usd;
        USDT_RATE = rates.usd; // USDT = USD
    });
}

/**
 * Сохранение курса USD/USDT
 */
function saveUsdRate() {
    const rate = parseFloat(document.getElementById('usdRateInput').value);
    
    if (isNaN(rate) || rate <= 0) {
        showMessage('Введите корректный курс', 'error');
        return;
    }
    
    if (typeof pywebview === 'undefined') {
        showMessage('API недоступен', 'error');
        return;
    }
    
    // Сохраняем один курс для USD и USDT
    pywebview.api.save_usd_rate(rate).then(result => {
        if (result.success) {
            // Также сохраняем для USDT
            pywebview.api.save_usdt_rate(rate).then(() => {
                USD_RATE = result.rate;
                USDT_RATE = result.rate;
                showMessage('Курс сохранен', 'success');
                // Обновляем итоги если открыта вкладка сбережений
                pywebview.api.get_savings_accounts().then(accounts => {
                    updateTotals(accounts);
                });
            });
        } else {
            showMessage('Ошибка сохранения', 'error');
        }
    });
}

/**
 * Обновление курса USD/USDT через интернет
 */
function updateUsdRateOnline() {
    if (typeof pywebview === 'undefined') {
        showMessage('API недоступен', 'error');
        return;
    }
    
    showMessage('Загрузка курса...', 'info');
    
    pywebview.api.fetch_usd_rate_online().then(result => {
        if (result.success) {
            // Обновляем оба курса одинаковым значением
            pywebview.api.save_usdt_rate(result.rate).then(() => {
                USD_RATE = result.rate;
                USDT_RATE = result.rate;
                document.getElementById('usdRateInput').value = result.rate.toFixed(2);
                showMessage(`Курс обновлен: ${result.rate.toFixed(2)} ₽`, 'success');
                // Обновляем итоги
                pywebview.api.get_savings_accounts().then(accounts => {
                    updateTotals(accounts);
                });
            });
        } else {
            showMessage('Ошибка загрузки: ' + result.error, 'error');
        }
    });
}

// Инициализация при загрузке страницы
document.addEventListener('DOMContentLoaded', function() {
    // Загрузка курсов при старте
    loadExchangeRates();
    
    // Загрузка списка счетов при старте (если открыта вкладка настроек)
    setTimeout(() => {
        const settingsContent = document.getElementById('settings-content');
        if (settingsContent && settingsContent.classList.contains('active')) {
            loadSavingsAccountsList();
        }
    }, 200);
    
    // Кнопка добавления счета в настройках
    const addBtn = document.getElementById('addSavingsAccountBtn');
    if (addBtn) {
        addBtn.addEventListener('click', addSavingsAccount);
    }
    
    // Загрузка сбережений при открытии вкладки
    const savingsTab = document.querySelector('[data-tab="savings-tab"]');
    if (savingsTab) {
        savingsTab.addEventListener('click', function() {
            setTimeout(() => {
                loadExchangeRates();
                loadSavings();
            }, 100);
        });
    }
    
    // Обработчики курса валют
    const saveUsdBtn = document.getElementById('saveUsdRateBtn');
    if (saveUsdBtn) {
        saveUsdBtn.addEventListener('click', saveUsdRate);
    }
    
    const updateUsdBtn = document.getElementById('updateUsdRateBtn');
    if (updateUsdBtn) {
        updateUsdBtn.addEventListener('click', updateUsdRateOnline);
    }
    
    // Загрузка курсов и списка счетов при переключении на вкладку настроек
    const settingsTab = document.querySelector('[data-tab="settings-tab"]');
    if (settingsTab) {
        settingsTab.addEventListener('click', function() {
            setTimeout(() => {
                loadExchangeRatesUI();
                loadSavingsAccountsList();
            }, 100);
        });
    }
});
