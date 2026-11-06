const auth = {
    API_BASE_URL: (window.location.hostname === "localhost" || window.location.hostname === "127.0.0.1")
        ? "http://localhost:3000"
        : window.location.origin,

    currentUser: null,
    isLoading: false,
    userCache: new Map(),
    authChecksDisabled: false,
    getWebSocketURL() {
        if (window.location.hostname === "localhost" || window.location.hostname === "127.0.0.1") {
            return "ws://localhost:3000";
        }

        return `wss://${window.location.host}`;
    },

    getStorageUser() {
        const storedUser = localStorage.getItem('user');

        if (!storedUser) {
            return null;
        }

        try {
            return JSON.parse(storedUser);
        } catch (error) {
            console.error('❌ Erro ao carregar usuário do localStorage:', error);
            localStorage.removeItem('user');
            localStorage.removeItem('isLoggedIn');
            return null;
        }
    },

    saveCurrentUser(user) {
        this.currentUser = user;

        if (user) {
            localStorage.setItem('user', JSON.stringify(user));
            localStorage.setItem('isLoggedIn', 'true');
            return;
        }

        localStorage.removeItem('user');
        localStorage.removeItem('isLoggedIn');
    },

    clearSession() {
        this.currentUser = null;
        this.userCache.clear();
        localStorage.removeItem('user');
        localStorage.removeItem('isLoggedIn');
        this.clearOAuthTempData();
    },

    dispatchUserUpdateEvent() {
        const event = new CustomEvent('userUpdated', {
            detail: { user: this.currentUser }
        });

        window.dispatchEvent(event);
    },
    async init() {
        try {
            console.log('🔧 Inicializando sistema de autenticação...');

            const storedUser = this.getStorageUser();
            const isLoggedIn = localStorage.getItem('isLoggedIn');

            if (storedUser && isLoggedIn === 'true') {
                this.currentUser = storedUser;
                console.log('✅ Usuário carregado do localStorage:', this.currentUser?.nome || 'Usuário');

                try {
                    await this.refreshCurrentUser();
                } catch (error) {
                    console.warn('⚠️ Não foi possível atualizar dados do servidor, mas mantendo sessão ativa');
                }
            } else {
                console.log('ℹ️ Nenhum usuário logado encontrado');
            }

            console.log('✅ Sistema de autenticação inicializado');
        } catch (error) {
            console.error('❌ Erro ao inicializar autenticação:', error);
        }
    },

    async refreshCurrentUser() {
        if (!this.currentUser?.email) return;

        try {
            console.log('🔄 Atualizando dados do usuário atual...');
            const response = await fetch(`${this.API_BASE_URL}/api/auth/me?email=${encodeURIComponent(this.currentUser.email)}`, {
                method: 'GET',
                headers: { 'Content-Type': 'application/json' }
            });

            if (response.ok) {
                const data = await response.json();
                this.saveCurrentUser(data.user);
                console.log('✅ Dados do usuário atualizados:', this.currentUser.nome);
                this.dispatchUserUpdateEvent();
                return data.user;
            }

            console.warn('⚠️ Não foi possível atualizar dados do usuário, mas mantendo sessão ativa');
            return this.currentUser;
        } catch (error) {
            console.error('❌ Erro ao atualizar dados do usuário:', error);
            return this.currentUser;
        }
    },

    async getUserProfile(userId) {
        if (!userId) return null;

        if (this.userCache.has(userId)) {
            return this.userCache.get(userId);
        }

        try {
            console.log('🔍 Buscando perfil do usuário:', userId);

            const response = await fetch(`${this.API_BASE_URL}/api/usuarios/${userId}`, {
                method: 'GET',
                headers: { 'Content-Type': 'application/json' }
            });

            if (response.ok) {
                const userData = await response.json();
                this.userCache.set(userId, userData);
                console.log('✅ Perfil do usuário encontrado:', userData.nome);
                return userData;
            }

            console.warn('⚠️ Usuário não encontrado:', userId);
            return null;
        } catch (error) {
            console.error('❌ Erro ao buscar perfil do usuário:', error);
            return null;
        }
    },

    disableAuthChecks() {
        console.log('🔓 Desabilitando verificações de autenticação...');
        this.authChecksDisabled = true;
    },

    enableAuthChecks() {
        console.log('🔒 Habilitando verificações de autenticação...');
        this.authChecksDisabled = false;
    },

    requireAuth() {
        if (this.authChecksDisabled) {
            console.log('🔓 Verificações de autenticação desabilitadas, permitindo acesso');
            return true;
        }

        console.log('🔍 Verificando autenticação...');

        if (!this.isLoggedIn()) {
            console.log('🚫 Usuário não autenticado, redirecionando para login...');
            window.location.href = 'index.html';
            return false;
        }

        console.log('✅ Usuário autenticado');
        return true;
    },

    requireGuest() {
        if (this.authChecksDisabled) {
            console.log('🔓 Verificações de autenticação desabilitadas, permitindo acesso');
            return true;
        }

        console.log('🔍 Verificando se usuário é guest...');

        if (this.isLoggedIn()) {
            console.log('🚫 Usuário já autenticado, redirecionando para home...');
            window.location.href = 'home.html';
            return false;
        }

        console.log('✅ Usuário não autenticado, pode acessar página de login');
        return true;
    },
    async login(credentials) {
        try {
            this.isLoading = true;
            console.log('🔐 Iniciando login...');

            const response = await fetch(`${this.API_BASE_URL}/api/auth/login`, {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify(credentials)
            });

            let data = {};
            try {
                data = await response.json();
            } catch (e) {
                console.warn('Resposta não era JSON:', e);
            }

            if (!response.ok) {
                throw new Error(data.message || 'Erro no login');
            }

            this.saveCurrentUser(data.user);
            console.log('✅ Login realizado com sucesso:', this.currentUser?.nome);
            this.dispatchUserUpdateEvent();
            return data;
        } catch (error) {
            console.error('❌ Erro no login:', error);
            throw error;
        } finally {
            this.isLoading = false;
        }
    },

    async register(userData) {
        try {
            const response = await fetch(`${this.API_BASE_URL}/api/auth/register`, {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify(userData)
            });

            let data = {};
            try {
                data = await response.json();
            } catch (e) {
                console.warn('Resposta não era JSON:', e);
            }

            if (!response.ok) {
                throw new Error(data.message || 'Erro no cadastro');
            }

            return data;
        } catch (error) {
            console.error('Erro no cadastro:', error);
            throw error;
        }
    },

    isLoggedIn() {
        const hasCurrentUser = this.currentUser !== null && this.currentUser !== undefined;
        const hasUserData = localStorage.getItem('user') !== null;
        const isLoggedInFlag = localStorage.getItem('isLoggedIn') === 'true';

        console.log('🔍 Verificando login:', {
            hasCurrentUser,
            hasUserData,
            isLoggedInFlag,
            currentUser: this.currentUser,
            localStorageUser: localStorage.getItem('user')
        });

        if (!isLoggedInFlag) {
            return false;
        }

        if (isLoggedInFlag && !hasCurrentUser && hasUserData) {
            try {
                const storedUser = JSON.parse(localStorage.getItem('user'));
                this.currentUser = storedUser;
                console.log('✅ Usuário carregado do localStorage durante verificação');
                return true;
            } catch (error) {
                console.error('❌ Erro ao carregar usuário do localStorage:', error);
                return false;
            }
        }

        return hasCurrentUser && isLoggedInFlag;
    },

    getCurrentUser() {
        if (!this.currentUser) {
            const storedUser = this.getStorageUser();
            if (storedUser) {
                this.currentUser = storedUser;
            }
        }

        return this.currentUser;
    },

    async logout() {
        try {
            console.log('🚪 Fazendo logout...');
            this.clearSession();

            try {
                await fetch(`${this.API_BASE_URL}/api/auth/logout`, {
                    method: 'POST',
                    credentials: 'include'
                });
            } catch (error) {
                console.warn('⚠️ Erro ao fazer logout no servidor:', error);
            }

            console.log('✅ Logout realizado');
            this.showMessage('Logout realizado com sucesso!', 'success');

            setTimeout(() => {
                window.location.href = 'index.html';
            }, 1000);
        } catch (error) {
            console.error('❌ Erro no logout:', error);
            this.showMessage('Erro ao fazer logout', 'error');
        }
    },

    requireLogin() {
        if (!this.isLoggedIn()) {
            window.location.href = 'index.html';
            return false;
        }

        return true;
    },
    async buscarProfissionaisHome() {
        try {
            const response = await fetch(`${this.API_BASE_URL}/api/profissionais/home`, {
                method: 'GET',
                headers: { 'Content-Type': 'application/json' }
            });

            if (!response.ok) {
                throw new Error('Erro ao buscar profissionais');
            }

            return await response.json();
        } catch (error) {
            console.error('Erro ao buscar profissionais home:', error);
            throw error;
        }
    },

    async buscarProfissionais(query) {
        try {
            const response = await fetch(`${this.API_BASE_URL}/api/profissionais?q=${encodeURIComponent(query)}`, {
                method: 'GET',
                headers: { 'Content-Type': 'application/json' }
            });

            if (!response.ok) {
                throw new Error('Erro ao buscar profissionais');
            }

            return await response.json();
        } catch (error) {
            console.error('Erro ao buscar profissionais:', error);
            throw error;
        }
    },

    async buscarConversas(userId) {
        try {
            const response = await fetch(`${this.API_BASE_URL}/api/usuarios/${userId}/conversas`, {
                method: 'GET',
                headers: { 'Content-Type': 'application/json' }
            });

            if (!response.ok) {
                throw new Error('Erro ao buscar conversas');
            }

            return await response.json();
        } catch (error) {
            console.error('Erro ao buscar conversas:', error);
            throw error;
        }
    },

    async buscarMensagens(conversaId) {
        try {
            const response = await fetch(`${this.API_BASE_URL}/api/conversas/${conversaId}/mensagens`, {
                method: 'GET',
                headers: { 'Content-Type': 'application/json' }
            });

            if (!response.ok) {
                throw new Error('Erro ao buscar mensagens');
            }

            return await response.json();
        } catch (error) {
            console.error('Erro ao buscar mensagens:', error);
            throw error;
        }
    },

    async enviarMensagem(conversaId, remetenteId, conteudo) {
        try {
            const response = await fetch(`${this.API_BASE_URL}/api/mensagens`, {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({
                    conversa_id: conversaId,
                    remetente_id: remetenteId,
                    conteudo: conteudo
                })
            });

            if (!response.ok) {
                throw new Error('Erro ao enviar mensagem');
            }

            return await response.json();
        } catch (error) {
            console.error('Erro ao enviar mensagem:', error);
            throw error;
        }
    },

    async marcarMensagensComoLidas(conversaId, userId) {
        try {
            const response = await fetch(`${this.API_BASE_URL}/api/conversas/${conversaId}/mensagens/lidas`, {
                method: 'PUT',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ userId: userId })
            });

            if (!response.ok) {
                throw new Error('Erro ao marcar mensagens como lidas');
            }

            return await response.json();
        } catch (error) {
            console.error('Erro ao marcar mensagens como lidas:', error);
            throw error;
        }
    },

    async iniciarChat(profissionalId, nomeProfissional) {
        try {
            const user = this.getCurrentUser();
            if (!user) {
                throw new Error('Usuário não logado');
            }

            const response = await fetch(`${this.API_BASE_URL}/api/conversas`, {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({
                    participante1_id: user.id,
                    participante2_id: profissionalId
                })
            });

            if (!response.ok) {
                throw new Error('Erro ao criar conversa');
            }

            const data = await response.json();
            window.location.href = 'messages.html';
            return data;
        } catch (error) {
            console.error('Erro ao iniciar chat:', error);
            this.showMessage('Erro ao iniciar conversa', 'error');
            throw error;
        }
    },
    showMessage(message, type = 'info') {
        const existingMessage = document.querySelector('.auth-message');
        if (existingMessage) existingMessage.remove();

        const messageElement = document.createElement('div');
        messageElement.className = `auth-message auth-message-${type}`;
        messageElement.textContent = message;

        messageElement.style.cssText = `
            position: fixed;
            top: 20px;
            right: 20px;
            padding: 12px 20px;
            border-radius: 8px;
            color: white;
            font-weight: 500;
            z-index: 9999;
            max-width: 300px;
            box-shadow: 0 4px 12px rgba(0,0,0,0.15);
            animation: slideIn 0.3s ease-out;
        `;

        switch (type) {
            case 'success':
                messageElement.style.backgroundColor = '#10b981';
                break;
            case 'error':
                messageElement.style.backgroundColor = '#ef4444';
                break;
            case 'warning':
                messageElement.style.backgroundColor = '#f59e0b';
                break;
            default:
                messageElement.style.backgroundColor = '#3b82f6';
        }

        if (!document.querySelector('#auth-message-styles')) {
            const styles = document.createElement('style');
            styles.id = 'auth-message-styles';
            styles.textContent = `
                @keyframes slideIn {
                    from { transform: translateX(100%); opacity: 0; }
                    to   { transform: translateX(0); opacity: 1; }
                }
                @keyframes slideOut {
                    from { transform: translateX(0); opacity: 1; }
                    to   { transform: translateX(100%); opacity: 0; }
                }
            `;
            document.head.appendChild(styles);
        }

        document.body.appendChild(messageElement);

        setTimeout(() => {
            messageElement.style.animation = 'slideOut 0.3s ease-in';
            setTimeout(() => messageElement.remove(), 300);
        }, 5000);
    },
    initWebSocket() {
        const user = this.getCurrentUser();
        if (!user) return null;

        try {
            const ws = new WebSocket(this.getWebSocketURL());

            ws.onopen = () => {
                ws.send(JSON.stringify({ type: 'auth', userId: user.id }));
                console.log('WebSocket conectado');
            };

            ws.onmessage = (event) => {
                const data = JSON.parse(event.data);
                console.log('Mensagem WS:', data);

                if (data.type === 'match_found') {
                    auth.showMessage(`Match encontrado: ${data.match.nome}!`, 'success');
                }
            };

            ws.onclose = () => console.log('WebSocket desconectado');
            ws.onerror = (error) => console.error('Erro WebSocket:', error);

            return ws;
        } catch (error) {
            console.error('Erro ao inicializar WebSocket:', error);
            return null;
        }
    },

    handleOAuthSuccess(userData) {
        console.log('✅ OAuth login bem-sucedido:', userData);
        this.saveCurrentUser(userData);
        this.dispatchUserUpdateEvent();
        return userData;
    },

    handleOAuthError(error) {
        console.error('❌ Erro no OAuth:', error);
        this.showMessage('Erro na autenticação OAuth', 'error');
        throw error;
    },

    needsAccountTypeSelection() {
        const oauthData = sessionStorage.getItem('oauth_temp_data');
        return !!oauthData;
    },

    getOAuthTempData() {
        const data = sessionStorage.getItem('oauth_temp_data');
        return data ? JSON.parse(data) : null;
    },

    clearOAuthTempData() {
        sessionStorage.removeItem('oauth_temp_data');
    }
};

window.auth = auth;
