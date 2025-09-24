// Script de debug para o sistema de autenticação
console.log('🔧 Iniciando debug do sistema de autenticação...');

// Verificar se o objeto auth está disponível
if (typeof auth !== 'undefined') {
    console.log('✅ Objeto auth encontrado');
    
    // Verificar estado atual
    console.log('📊 Estado atual:', {
        currentUser: auth.currentUser,
        isLoggedIn: auth.isLoggedIn(),
        localStorage: {
            user: localStorage.getItem('user'),
            isLoggedIn: localStorage.getItem('isLoggedIn')
        }
    });
    
    // Função para testar login
    window.testAuth = async function() {
        console.log('🧪 Testando sistema de autenticação...');
        
        try {
            await auth.init();
            console.log('✅ Inicialização concluída');
            console.log('📊 Estado após inicialização:', {
                currentUser: auth.currentUser,
                isLoggedIn: auth.isLoggedIn()
            });
        } catch (error) {
            console.error('❌ Erro na inicialização:', error);
        }
    };
    
    // Função para desabilitar verificações de autenticação
    window.disableAuth = function() {
        console.log('🔓 Desabilitando verificações de autenticação...');
        auth.disableAuthChecks();
        console.log('✅ Verificações desabilitadas - você pode navegar livremente');
    };
    
    // Função para habilitar verificações de autenticação
    window.enableAuth = function() {
        console.log('🔒 Habilitando verificações de autenticação...');
        auth.enableAuthChecks();
        console.log('✅ Verificações habilitadas');
    };
    
    // Executar teste automaticamente
    setTimeout(() => {
        testAuth();
    }, 1000);
    
} else {
    console.error('❌ Objeto auth não encontrado');
}

// Função para limpar dados de teste
window.clearAuthData = function() {
    console.log('🧹 Limpando dados de autenticação...');
    localStorage.removeItem('user');
    localStorage.removeItem('isLoggedIn');
    if (auth) {
        auth.currentUser = null;
    }
    console.log('✅ Dados limpos');
    location.reload();
};

console.log('🔧 Debug do sistema de autenticação carregado');
console.log('💡 Use testAuth() para testar o sistema');
console.log('💡 Use clearAuthData() para limpar dados');
console.log('🔓 Use disableAuth() para desabilitar verificações de autenticação');
console.log('🔒 Use enableAuth() para habilitar verificações de autenticação');
