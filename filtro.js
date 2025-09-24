document.addEventListener('DOMContentLoaded', () => {
    // Verificar se o usuário está logado
    if (!auth.requireAuth()) {
        return; // Redirecionamento já foi feito
    }

    const user = auth.getCurrentUser();
    const userId = user.id;
    const userType = user.tipo_usuario === 'profissional' ? 'profissional' : 'comum';

    const categorias = document.querySelectorAll('.botao-categoria');
    let categoriaSelecionada = null;

    const btnConfirmar = document.createElement('button');
    btnConfirmar.textContent = 'Buscar Match';
    btnConfirmar.className = 'btn-confirmar';
    btnConfirmar.style.cssText = `
        display: none;
        width: 100%;
        padding: 12px 24px;
        background: linear-gradient(135deg, #667eea 0%, #764ba2 100%);
        color: white;
        border: none;
        border-radius: 8px;
        font-size: 16px;
        font-weight: 600;
        cursor: pointer;
        margin-top: 20px;
        transition: all 0.3s ease;
    `;
  
    const containerCard = document.querySelector('.container-card');
    containerCard.appendChild(btnConfirmar);

    let resultadoDiv = null;
    let loadingDiv = null;
    let ws = null;

    // --- Conexão WebSocket ---
    function conectarWebSocket() {
        // Conectar ao servidor Node.js na porta 3000
        const wsUrl = window.location.hostname === 'localhost' || window.location.hostname === '127.0.0.1' 
            ? 'ws://localhost:3000' 
            : `ws://${window.location.host}`;
        
        console.log('🔗 Tentando conectar WebSocket em:', wsUrl);
        ws = new WebSocket(wsUrl);

        ws.onopen = () => {
            console.log('🔗 Conexão WebSocket estabelecida com sucesso!');
            console.log('👤 Autenticando usuário:', userId);
            
            // Autentica o usuário
            ws.send(JSON.stringify({ 
                type: 'auth', 
                userId: userId 
            }));
        };

        ws.onmessage = (event) => {
            try {
                const data = JSON.parse(event.data);
                console.log('📨 Mensagem WebSocket recebida:', data);

                if (data.type === 'match_found') {
                    console.log('🎯 Match encontrado!', data);
                    
                    if (loadingDiv) {
                        loadingDiv.remove();
                    }
                    
                    // Salva os dados do match
                    sessionStorage.setItem('matchData', JSON.stringify({
                        roomId: data.roomId,
                        partner: data.partner,
                        categoria: data.categoria,
                        timestamp: Date.now()
                    }));
                    
                    // Redireciona para a tela de match
                    window.location.href = 'MATCH.html';
                }
            } catch (error) {
                console.error('❌ Erro ao processar mensagem WebSocket:', error);
            }
        };

        ws.onclose = () => {
            console.log('🔌 Conexão WebSocket encerrada.');
            // Tentar reconectar após 3 segundos
            setTimeout(conectarWebSocket, 3000);
        };

        ws.onerror = (err) => {
            console.error('❌ Erro no WebSocket:', err);
            console.error('❌ Detalhes do erro:', {
                readyState: ws.readyState,
                url: ws.url,
                protocol: ws.protocol
            });
        };
    }

    // Iniciar conexão WebSocket
    conectarWebSocket();

    // --- Lógica de Interface (botões) ---
    categorias.forEach(btn => {
        btn.addEventListener('click', () => {
            // Remove seleção anterior
            categorias.forEach(b => {
                b.style.border = 'none';
                b.style.backgroundColor = '';
                b.style.color = '';
            });
            
            // Seleciona o botão clicado
            btn.style.border = '2px solid #2563EB';
            btn.style.backgroundColor = '#EBF8FF';
            btn.style.color = '#2563EB';
            
            categoriaSelecionada = btn.querySelector('span').textContent;
            btnConfirmar.style.display = 'block';
            
            console.log('📋 Categoria selecionada:', categoriaSelecionada);
        });
    });

    btnConfirmar.addEventListener('click', () => {
        if (!categoriaSelecionada) {
            auth.showMessage('Selecione uma categoria primeiro!', 'warning');
            return;
        }

        if (resultadoDiv) resultadoDiv.remove();
        if (loadingDiv) loadingDiv.remove();

        // Desabilita o botão
        btnConfirmar.disabled = true;
        btnConfirmar.textContent = 'Buscando...';

        // Tela de carregamento
        loadingDiv = document.createElement('div');
        loadingDiv.style.cssText = `
            margin-top: 20px;
            display: flex;
            flex-direction: column;
            align-items: center;
            gap: 15px;
            padding: 20px;
            background: #f8fafc;
            border-radius: 12px;
            border: 1px solid #e2e8f0;
        `;
        
        loadingDiv.innerHTML = `
            <div class="spinner" style="
                border: 4px solid #f3f3f3;
                border-top: 4px solid #2563EB;
                border-radius: 50%;
                width: 32px;
                height: 32px;
                animation: spin 1s linear infinite;"></div>
            <div style="text-align: center;">
                <p style="font-weight: 600; color: #1e293b; margin: 0;">Procurando match...</p>
                <p style="font-size: 14px; color: #64748b; margin: 5px 0 0 0;">Categoria: ${categoriaSelecionada}</p>
                <p style="font-size: 12px; color: #94a3b8; margin: 5px 0 0 0;">Aguarde enquanto encontramos o profissional ideal</p>
            </div>
        `;
        
        containerCard.appendChild(loadingDiv);
        
        // Adicionar CSS para animação
        if (!document.querySelector('#spinner-styles')) {
            const styles = document.createElement('style');
            styles.id = 'spinner-styles';
            styles.textContent = `
                @keyframes spin {
                    0% { transform: rotate(0deg); }
                    100% { transform: rotate(360deg); }
                }
            `;
            document.head.appendChild(styles);
        }
        
        console.log('🔍 Iniciando busca por match:', {
            userId: userId,
            userType: userType,
            categoria: categoriaSelecionada
        });
        
        // Verificar estado da conexão WebSocket
        console.log('🔍 Estado do WebSocket:', {
            ws: !!ws,
            readyState: ws ? ws.readyState : 'null',
            OPEN: WebSocket.OPEN
        });
        
        // Enviar mensagem via WebSocket para iniciar a busca por match
        if (ws && ws.readyState === WebSocket.OPEN) {
            console.log('📤 Enviando requisição de match:', {
                userId: userId,
                userType: userType,
                categoria: categoriaSelecionada
            });
            
            ws.send(JSON.stringify({
                type: 'request_match',
                userId: userId,
                userType: userType,
                categoria: categoriaSelecionada
            }));
        } else {
            console.error('❌ WebSocket não está conectado');
            console.error('❌ Estado atual:', ws ? ws.readyState : 'WebSocket é null');
            
            auth.showMessage('Erro de conexão. Tentando reconectar...', 'error');
            
            // Tentar reconectar
            conectarWebSocket();
            
            // Restaurar botão após 2 segundos
            setTimeout(() => {
                btnConfirmar.disabled = false;
                btnConfirmar.textContent = 'Buscar Match';
                if (loadingDiv) loadingDiv.remove();
            }, 2000);
        }
    });

    // Adicionar hover effects aos botões
    categorias.forEach(btn => {
        btn.addEventListener('mouseenter', () => {
            if (!btn.style.border || btn.style.border === 'none') {
                btn.style.backgroundColor = '#f1f5f9';
            }
        });
        
        btn.addEventListener('mouseleave', () => {
            if (!btn.style.border || btn.style.border === 'none') {
                btn.style.backgroundColor = '';
            }
        });
    });
});
