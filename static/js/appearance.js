/**
 * Модуль настроек внешнего вида
 */

/**
 * Загрузка всех настроек внешнего вида
 */
function loadAppearanceSettings() {
    if (typeof pywebview === 'undefined') return;
    
    // Загрузка debug режима
    pywebview.api.get_debug_mode().then(debugMode => {
        document.getElementById('debugModeCheckbox').checked = debugMode;
        console.log('✅ Debug режим загружен:', debugMode);
    }).catch(err => {
        console.error('❌ Ошибка загрузки debug режима:', err);
    });
    
    // Загрузка настроек окна
    pywebview.api.get_window_settings().then(settings => {
        document.getElementById('windowWidthInput').value = settings.width;
        document.getElementById('windowHeightInput').value = settings.height;
        document.getElementById('resizableCheckbox').checked = settings.resizable;
        document.getElementById('framelessCheckbox').checked = settings.frameless;
        console.log('✅ Настройки окна загружены:', settings);
    }).catch(err => {
        console.error('❌ Ошибка загрузки настроек окна:', err);
    });
}

/**
 * Сохранение всех настроек внешнего вида
 */
function saveAppearanceSettings() {
    if (typeof pywebview === 'undefined') {
        showMessage('API недоступен', 'error');
        return;
    }
    
    // Сохранение debug режима
    const debugEnabled = document.getElementById('debugModeCheckbox').checked;
    
    // Сохранение настроек окна
    const windowSettings = {
        width: parseInt(document.getElementById('windowWidthInput').value) || 1500,
        height: parseInt(document.getElementById('windowHeightInput').value) || 874,
        resizable: document.getElementById('resizableCheckbox').checked,
        frameless: document.getElementById('framelessCheckbox').checked
    };
    
    // Валидация размеров
    if (windowSettings.width < 800 || windowSettings.width > 3840) {
        showMessage('Ширина окна должна быть от 800 до 3840 пикселей', 'error');
        return;
    }
    
    if (windowSettings.height < 600 || windowSettings.height > 2160) {
        showMessage('Высота окна должна быть от 600 до 2160 пикселей', 'error');
        return;
    }
    
    // Сохраняем обе настройки
    Promise.all([
        pywebview.api.save_debug_mode(debugEnabled),
        pywebview.api.save_window_settings(windowSettings)
    ]).then(results => {
        const allSuccess = results.every(r => r.success);
        if (allSuccess) {
            showMessage('Настройки сохранены. Перезапустите приложение для применения изменений.', 'success');
        } else {
            showMessage('Ошибка сохранения некоторых настроек', 'error');
        }
    }).catch(err => {
        console.error('❌ Ошибка сохранения настроек:', err);
        showMessage('Ошибка сохранения настроек', 'error');
    });
}

/**
 * Инициализация
 */
document.addEventListener('DOMContentLoaded', function() {
    // Кнопка сохранения всех настроек
    const saveBtn = document.getElementById('saveAppearanceSettingsBtn');
    if (saveBtn) {
        saveBtn.addEventListener('click', saveAppearanceSettings);
    }
    
    // Загрузка настроек при переключении на вкладку "Внешний вид"
    const appearanceTab = document.querySelector('[data-settings-tab="appearance-settings"]');
    if (appearanceTab) {
        appearanceTab.addEventListener('click', function() {
            setTimeout(() => loadAppearanceSettings(), 100);
        });
    }
});
