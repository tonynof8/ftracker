/**
 * Модуль основных настроек приложения
 */

/**
 * Загрузка настроек приложения
 */
function loadAppSettings() {
    if (typeof pywebview === 'undefined') return;
    
    pywebview.api.get_app_settings().then(settings => {
        document.getElementById('debugModeCheckbox').checked = settings.debug;
        document.getElementById('resizableCheckbox').checked = settings.resizable;
        document.getElementById('windowWidthInput').value = settings.window_width;
        document.getElementById('windowHeightInput').value = settings.window_height;
        
        console.log('✅ Настройки приложения загружены:', settings);
    }).catch(err => {
        console.error('❌ Ошибка загрузки настроек приложения:', err);
    });
}

/**
 * Сохранение настроек приложения
 */
function saveAppSettings() {
    if (typeof pywebview === 'undefined') {
        showMessage('API недоступен', 'error');
        return;
    }
    
    const settings = {
        debug: document.getElementById('debugModeCheckbox').checked,
        resizable: document.getElementById('resizableCheckbox').checked,
        window_width: parseInt(document.getElementById('windowWidthInput').value) || 1400,
        window_height: parseInt(document.getElementById('windowHeightInput').value) || 900
    };
    
    pywebview.api.save_app_settings(settings).then(result => {
        if (result.success) {
            showMessage('Настройки сохранены. Перезапустите приложение для применения изменений Debug и Resizable.', 'success');
        } else {
            showMessage('Ошибка сохранения настроек', 'error');
        }
    }).catch(err => {
        console.error('❌ Ошибка сохранения настроек:', err);
        showMessage('Ошибка сохранения настроек', 'error');
    });
}

/**
 * Применение размера окна
 */
function applyWindowSize() {
    if (typeof pywebview === 'undefined') {
        showMessage('API недоступен', 'error');
        return;
    }
    
    const width = parseInt(document.getElementById('windowWidthInput').value);
    const height = parseInt(document.getElementById('windowHeightInput').value);
    
    if (!width || width < 800 || width > 3840) {
        showMessage('Ширина должна быть от 800 до 3840 пикселей', 'error');
        return;
    }
    
    if (!height || height < 600 || height > 2160) {
        showMessage('Высота должна быть от 600 до 2160 пикселей', 'error');
        return;
    }
    
    pywebview.api.apply_window_size(width, height).then(result => {
        if (result.success) {
            showMessage('Размер окна изменен', 'success');
        } else {
            showMessage('Ошибка изменения размера окна', 'error');
        }
    }).catch(err => {
        console.error('❌ Ошибка применения размера окна:', err);
        showMessage('Ошибка применения размера окна', 'error');
    });
}

/**
 * Инициализация
 */
document.addEventListener('DOMContentLoaded', function() {
    // Кнопка сохранения настроек приложения
    const saveBtn = document.getElementById('saveAppSettingsBtn');
    if (saveBtn) {
        saveBtn.addEventListener('click', saveAppSettings);
    }
    
    // Кнопка применения размера окна
    const applyBtn = document.getElementById('applyWindowSizeBtn');
    if (applyBtn) {
        applyBtn.addEventListener('click', applyWindowSize);
    }
    
    // Загрузка настроек при переключении на вкладку "Основные"
    const appearanceTab = document.querySelector('[data-settings-tab="appearance-settings"]');
    if (appearanceTab) {
        appearanceTab.addEventListener('click', function() {
            setTimeout(() => loadAppSettings(), 100);
        });
    }
});
