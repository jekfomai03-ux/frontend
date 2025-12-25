/**
 * Система управления авторизацией
 * Проверяет статус авторизации и управляет отображением кнопок входа/выхода
 */

class AuthManager {
    constructor() {
        this.API_BASE_URL = this.getApiBaseUrl();
        this.isAuthenticated = false;
        this.user = null;
        this.init();
    }

    getApiBaseUrl() {
        try {
            const stored = localStorage.getItem('apiBaseUrl');
            if (stored && /^https?:\/\//i.test(stored)) return stored;
        } catch(_) {}
        const proto = window.location.protocol || 'http:';
        const host = window.location.hostname || 'localhost';
        const port = '8000';
        return `${proto}//${host}:${port}`;
    }

    async init() {
        // Принудительно очищаем localStorage для тестирования
        // localStorage.clear();
        // console.log('localStorage очищен');
        
        await this.checkAuthStatus();
        this.updateUI();
        this.setupEventListeners();
    }

    async checkAuthStatus() {
        try {
            const accessToken = localStorage.getItem('authAccessToken');
            const refreshToken = localStorage.getItem('authRefreshToken');
            const userData = localStorage.getItem('authUser');

            if (!accessToken || !refreshToken) {
                this.isAuthenticated = false;
                this.user = null;
                return;
            }

            // Проверяем валидность токена
            const isValid = await this.validateToken(accessToken);
            
            if (isValid) {
                this.isAuthenticated = true;
                this.user = userData ? JSON.parse(userData) : null;
            } else {
                // Пытаемся обновить токен
                const refreshed = await this.refreshAccessToken(refreshToken);
                if (refreshed) {
                    this.isAuthenticated = true;
                    this.user = userData ? JSON.parse(userData) : null;
                } else {
                    this.logout();
                }
            }
        } catch (error) {
            console.error('Ошибка проверки авторизации:', error);
            this.logout();
        }
    }

    async validateToken(token) {
        try {
            const response = await fetch(`${this.API_BASE_URL}/auth/profile/`, {
                method: 'GET',
                headers: {
                    'Authorization': `Bearer ${token}`,
                    'Content-Type': 'application/json'
                }
            });
            return response.ok;
        } catch (error) {
            console.error('Ошибка валидации токена:', error);
            return false;
        }
    }

    async refreshAccessToken(refreshToken) {
        try {
            const response = await fetch(`${this.API_BASE_URL}/auth/jwt/refresh/`, {
                method: 'POST',
                headers: {
                    'Content-Type': 'application/json'
                },
                body: JSON.stringify({ refresh: refreshToken })
            });

            if (response.ok) {
                const data = await response.json();
                localStorage.setItem('authAccessToken', data.access);
                return true;
            }
            return false;
        } catch (error) {
            console.error('Ошибка обновления токена:', error);
            return false;
        }
    }

    updateUI() {
        this.updateLoginButtons();
        this.updateUserInfo();
    }

    updateLoginButtons() {
        // Находим все кнопки входа на странице
        const loginButtons = document.querySelectorAll('.btn-login, [href*="etrance.html"], [href*="registr.html"]');
        
        loginButtons.forEach(button => {
            if (this.isAuthenticated) {
                // Пользователь авторизован - скрываем кнопку входа
                button.style.display = 'none';
            } else {
                // Пользователь не авторизован - показываем кнопку входа
                button.style.display = '';
            }
        });

        // Скрываем/показываем выпадающее меню пользователя
        const userMenus = document.querySelectorAll('.user-menu');
        userMenus.forEach(menu => {
            if (this.isAuthenticated) {
                menu.style.display = 'block';
            } else {
                menu.style.display = 'none';
            }
        });

        // Обновляем мобильное меню
        this.updateMobileMenu();
    }

    updateMobileMenu() {
        const mobileMenu = document.getElementById('mobileMenu');
        if (!mobileMenu) return;

        // Находим кнопки входа в мобильном меню
        const mobileLoginButtons = mobileMenu.querySelectorAll('[href*="etrance.html"], [href*="registr.html"]');
        
        mobileLoginButtons.forEach(button => {
            if (this.isAuthenticated) {
                button.style.display = 'none';
            } else {
                button.style.display = '';
            }
        });

        // Добавляем кнопку выхода в мобильное меню если пользователь авторизован
        if (this.isAuthenticated) {
            this.addLogoutToMobileMenu();
        }
    }

    addLogoutToMobileMenu() {
        const mobileMenu = document.getElementById('mobileMenu');
        if (!mobileMenu) return;

        // Проверяем, есть ли уже кнопка выхода
        const existingLogout = mobileMenu.querySelector('.logout-button');
        if (existingLogout) return;

        // Создаем кнопку выхода
        const logoutButton = document.createElement('li');
        logoutButton.className = 'mobile-nav-item logout-button';
        logoutButton.innerHTML = `
            <a href="#" class="mobile-nav-link logout-link">
                <i class="fas fa-sign-out-alt"></i>
                Выйти
            </a>
        `;

        // Добавляем обработчик клика
        logoutButton.addEventListener('click', (e) => {
            e.preventDefault();
            this.logout();
        });

        // Добавляем в конец мобильного меню
        const mobileNav = mobileMenu.querySelector('.mobile-nav');
        if (mobileNav) {
            mobileNav.appendChild(logoutButton);
        }
    }

    updateUserInfo() {
        if (!this.isAuthenticated || !this.user) return;

        // Обновляем информацию о пользователе в header
        const userButtons = document.querySelectorAll('.btn-login span');
        userButtons.forEach(button => {
            if (button.textContent === 'Войти' || button.textContent.includes('Войти')) {
                button.textContent = this.user.username || this.user.email || 'Пользователь';
            }
        });

        // Обновляем имя пользователя в кнопке профиля
        const userNameElements = document.querySelectorAll('#userName');
        userNameElements.forEach(element => {
            element.textContent = this.user.username || this.user.email || 'Пользователь';
        });

        // Обновляем ссылки на профиль
        const profileLinks = document.querySelectorAll('.btn-profile[href*="profill.html"]');
        profileLinks.forEach(link => {
            link.href = 'profill.html';
        });

        // Показываем выпадающее меню пользователя
        const userMenus = document.querySelectorAll('.user-menu');
        userMenus.forEach(menu => {
            menu.style.display = 'block';
        });
    }

    setupEventListeners() {
        // Добавляем обработчики для кнопок выхода
        document.addEventListener('click', (e) => {
            if (e.target.classList.contains('logout-link') || 
                e.target.closest('.logout-link')) {
                e.preventDefault();
                this.logout();
            }
        });

        // Обработчик для обновления UI при изменении localStorage
        window.addEventListener('storage', (e) => {
            if (e.key === 'authAccessToken' || e.key === 'authUser') {
                this.checkAuthStatus().then(() => {
                    this.updateUI();
                });
            }
        });
    }

    async logout() {
        try {
            const refreshToken = localStorage.getItem('authRefreshToken');
            
            if (refreshToken) {
                // Отправляем запрос на сервер для blacklist токена
                await fetch(`${this.API_BASE_URL}/auth/logout/`, {
                    method: 'POST',
                    headers: {
                        'Content-Type': 'application/json'
                    },
                    body: JSON.stringify({ refresh_token: refreshToken })
                });
            }
        } catch (error) {
            console.error('Ошибка при выходе:', error);
        } finally {
            // Очищаем localStorage
            localStorage.removeItem('authAccessToken');
            localStorage.removeItem('authRefreshToken');
            localStorage.removeItem('authUser');
            
            // Обновляем состояние
            this.isAuthenticated = false;
            this.user = null;
            
            // Обновляем UI
            this.updateUI();
            
            // Перенаправляем на главную страницу
            if (window.location.pathname.includes('profill.html') || 
                window.location.pathname.includes('indexPeop.html')) {
                window.location.href = 'index.html';
            }
        }
    }

    // Метод для принудительного обновления состояния авторизации
    async refreshAuthStatus() {
        await this.checkAuthStatus();
        this.updateUI();
    }

    // Метод для получения текущего пользователя
    getCurrentUser() {
        return this.user;
    }

    // Метод для проверки авторизации
    isUserAuthenticated() {
        return this.isAuthenticated;
    }
}

// Создаем глобальный экземпляр
window.authManager = new AuthManager();

// Экспортируем для использования в других модулях
if (typeof module !== 'undefined' && module.exports) {
    module.exports = AuthManager;
}
