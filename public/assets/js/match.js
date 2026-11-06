document.addEventListener('DOMContentLoaded', () => {
    // Verificar se o usuário está logado
    if (!auth.requireAuth()) {
        return; // Redirecionamento já foi feito
    }

    // Verificar se há dados de match
    const matchData = sessionStorage.getItem('matchData');
    if (!matchData) {
        window.location.href = '/filtro';
        return;
    }

    const match = JSON.parse(matchData);
    const user = auth.getCurrentUser();
    
    console.log('🎯 Dados do match carregados:', match);
    console.log('👤 Usuário atual:', user);
    
    // Elementos DOM
    const timerText = document.getElementById('timer-text');
    const partnerName = document.getElementById('partner-name');
    const partnerProfession = document.getElementById('partner-profession');
    const partnerBio = document.getElementById('partner-bio');
    const partnerSpecialty = document.getElementById('partner-specialty');
    const matchCategoria = document.getElementById('match-categoria');
    const chatScreen = document.getElementById('chat-screen');
    const chatMessages = document.getElementById('chat-messages');
    const chatInput = document.getElementById('chat-input');
    const sendButton = document.getElementById('send-message');
    const profileModal = document.getElementById('profile-modal');
    const modalBody = document.getElementById('modal-body');

    // Novos botões
    const nextButton = document.getElementById('next-professional');
    const singleSessionButton = document.getElementById('single-session');
    const monthlySubscriptionButton = document.getElementById('monthly-subscription');

    // Controle de pagamento/conversa
    let isPaid = false;
    let paymentRequired = false;
    let timeExpired = false; // quando true, chat fica permanentemente desabilitado após o timer

    function setChatEnabled(enabled) {
        if (chatInput) chatInput.disabled = !enabled;
        if (sendButton) sendButton.disabled = !enabled;
        const statusEl = document.getElementById('chat-status');
        if (statusEl) {
            if (!enabled) {
                if (timeExpired) {
                    statusEl.textContent = 'Tempo finalizado';
                } else {
                    statusEl.textContent = user.tipo_usuario === 'profissional'
                        ? 'Aguardando confirmação de pagamento do cliente...'
                        : 'Pagamento necessário para continuar a conversa.';
                }
            } else {
                statusEl.textContent = 'Online';
            }
        }
    }

    // Timer de 3 minutos
    let timeLeft = 180; // 3 minutos em segundos
    let timerInterval;

    function startTimer() {
        timerInterval = setInterval(() => {
            timeLeft--;
            
            const minutes = Math.floor(timeLeft / 60);
            const seconds = timeLeft % 60;
            timerText.textContent = `${minutes.toString().padStart(2, '0')}:${seconds.toString().padStart(2, '0')}`;
            
            // Mudar cor quando restar menos de 30 segundos
            if (timeLeft <= 30) {
                timerText.style.color = '#ff6b6b';
            }
            
            if (timeLeft <= 0) {
                clearInterval(timerInterval);
                endMatch();
            }
        }, 1000);
    }

    function endMatch() {
        timeExpired = true;
        paymentRequired = true;
        setChatEnabled(false);

        // Fechar chat e bloquear botões não permitidos
        if (chatScreen) chatScreen.classList.add('hidden');
        const viewProfileBtn = document.getElementById('view-profile');
        const openChatBtn = document.getElementById('open-chat');
        const disableBtn = (btn) => {
            if (!btn) return;
            btn.disabled = true;
            btn.style.pointerEvents = 'none';
            btn.style.opacity = '0.6';
        };

        if (user.tipo_usuario === 'comum') {
            auth.showMessage('Tempo finalizado. Escolha uma opção para prosseguir.', 'warning');

            // Apenas os 3 botões ficam clicáveis
            if (nextButton) {
                nextButton.style.display = 'block';
                nextButton.disabled = false;
                nextButton.style.pointerEvents = 'auto';
                nextButton.style.opacity = '1';
            }
            if (singleSessionButton) {
                singleSessionButton.style.display = 'block';
                singleSessionButton.disabled = false;
                singleSessionButton.style.pointerEvents = 'auto';
                singleSessionButton.style.opacity = '1';
            }
            if (monthlySubscriptionButton) {
                monthlySubscriptionButton.style.display = 'block';
                monthlySubscriptionButton.disabled = false;
                monthlySubscriptionButton.style.pointerEvents = 'auto';
                monthlySubscriptionButton.style.opacity = '1';
            }

            disableBtn(viewProfileBtn);
            disableBtn(openChatBtn);
        } else {
            auth.showMessage('Aguardando confirmação de pagamento do cliente...', 'warning');
            // Profissional não vê os 3 botões e não pode interagir com outros
            if (nextButton) nextButton.style.display = 'none';
            if (singleSessionButton) singleSessionButton.style.display = 'none';
            if (monthlySubscriptionButton) monthlySubscriptionButton.style.display = 'none';

            disableBtn(viewProfileBtn);
            disableBtn(openChatBtn);
        }
    }

    // Carregar dados do parceiro
    function loadPartnerData() {
        const partner = match.partner;
        
        console.log('👥 Carregando dados do parceiro:', partner);
        
        // Dados básicos
        partnerName.textContent = partner.nome || 'Nome não disponível';
        matchCategoria.textContent = match.categoria || 'Categoria não especificada';
        
        // Verificar se o parceiro é profissional
        if (partner.tipo_usuario === 'profissional' && partner.profissional) {
            // Dados profissionais
            partnerProfession.textContent = partner.profissional.profissao || 'Profissional';
            partnerBio.textContent = partner.profissional.biografia || 'Biografia não disponível.';
            partnerSpecialty.textContent = partner.profissional.especialidades?.map(esp => esp.nome).join(', ') || 'Não especificado';
            
            // Atualizar elementos do chat
            document.getElementById('chat-name').textContent = partner.nome || 'Nome não disponível';
            document.getElementById('chat-photo').src = partner.profissional.foto || 'https://via.placeholder.com/50';
            document.getElementById('partner-photo').src = partner.profissional.foto || 'https://via.placeholder.com/150';
        } else {
            // Usuário comum
            partnerProfession.textContent = 'Usuário';
            partnerBio.textContent = 'Usuário comum da plataforma.';
            partnerSpecialty.textContent = 'Não aplicável';
            
            // Atualizar elementos do chat
            document.getElementById('chat-name').textContent = partner.nome || 'Nome não disponível';
            document.getElementById('chat-photo').src = 'https://via.placeholder.com/50';
            document.getElementById('partner-photo').src = 'https://via.placeholder.com/150';
        }
        
        console.log('✅ Dados do parceiro carregados com sucesso');
    }

    // Configurar botões baseado no tipo de usuário
    function setupButtons() {
        console.log('🛠️ Configurando botões: chat habilitado para ambos; ações aparecem após o timer');
        
        // Botão de chat visível para ambos os lados
        const chatButton = document.getElementById('open-chat');
        if (chatButton) chatButton.style.display = 'block';

        // Esconder botões de ação inicialmente
        if (nextButton) nextButton.style.display = 'none';
        if (singleSessionButton) singleSessionButton.style.display = 'none';
        if (monthlySubscriptionButton) monthlySubscriptionButton.style.display = 'none';

        // Profissional nunca vê os 3 botões de ação
        if (user.tipo_usuario === 'profissional') {
            if (nextButton) nextButton.style.display = 'none';
            if (singleSessionButton) singleSessionButton.style.display = 'none';
            if (monthlySubscriptionButton) monthlySubscriptionButton.style.display = 'none';
        }
    }

    // WebSocket para chat
    let ws = null;
    let conversationId = null;
    let roomId = match.roomId;

    function connectWebSocket() {
        // Conectar ao servidor Node.js na porta 3000
        const wsUrl = window.location.hostname === 'localhost' || window.location.hostname === '127.0.0.1' 
            ? 'ws://localhost:3000' 
            : `ws://${window.location.host}`;
        
        console.log('🔗 Tentando conectar WebSocket em:', wsUrl);
        ws = new WebSocket(wsUrl);
        
        ws.onopen = () => {
            console.log('🔗 WebSocket conectado para chat');
            // Autenticar o usuário
            ws.send(JSON.stringify({
                type: 'auth',
                userId: user.id
            }));
            
            // Criar conversa se não existir
            if (!conversationId) {
                createConversation();
            }
        };

        ws.onmessage = (event) => {
            try {
                const data = JSON.parse(event.data);
                console.log('📨 Mensagem recebida:', data);

                if (data.type === 'chat_message') {
                    addMessage(data.message, data.senderId !== user.id);
                } else if (data.type === 'conversation_created') {
                    conversationId = data.conversationId;
                    console.log('💬 Conversa criada:', conversationId);
                } else if (data.type === 'error') {
                    console.error('❌ Erro WebSocket:', data.message);
                    auth.showMessage(data.message, 'error');
                }
            } catch (error) {
                console.error('❌ Erro ao processar mensagem:', error);
            }
        };

        ws.onclose = () => {
            console.log('🔌 WebSocket desconectado');
            setTimeout(connectWebSocket, 3000);
        };

        ws.onerror = (error) => {
            console.error('❌ Erro WebSocket:', error);
        };
    }

    // Criar conversa
    async function createConversation() {
        try {
            const response = await fetch(`${auth.API_BASE_URL}/api/conversas`, {
                method: 'POST',
                headers: {
                    'Content-Type': 'application/json',
                    'Authorization': `Bearer ${localStorage.getItem('token')}`
                },
                body: JSON.stringify({
                    profissionalId: match.partner._id,
                    clienteId: user.id
                })
            });

            if (response.ok) {
                const data = await response.json();
                conversationId = data._id;
                console.log('💬 Conversa criada:', conversationId);
            }
        } catch (error) {
            console.error('❌ Erro ao criar conversa:', error);
        }
    }

    // Funções do chat
    function addMessage(message, isFromPartner = false) {
        const messageDiv = document.createElement('div');
        messageDiv.className = `message ${isFromPartner ? 'message-received' : 'message-sent'}`;
        
        const time = new Date().toLocaleTimeString('pt-BR', { 
            hour: '2-digit', 
            minute: '2-digit' 
        });
        
        messageDiv.innerHTML = `
            <div class="message-content">
                <p>${message}</p>
                <span class="message-time">${time}</span>
            </div>
        `;
        
        chatMessages.appendChild(messageDiv);
        chatMessages.scrollTop = chatMessages.scrollHeight;
        
        console.log(`💬 Mensagem ${isFromPartner ? 'recebida' : 'enviada'}:`, message);
    }

    function sendMessage() {
        const message = chatInput.value.trim();
        if (!message) return;

        // Bloqueio definitivo após o tempo expirar
        if (timeExpired) {
            auth.showMessage('Tempo finalizado. Não é mais possível conversar.', 'warning');
            return;
        }

        // Bloqueio de chat até o pagamento (antes do tempo expirar, se aplicável)
        if (paymentRequired && !isPaid) {
            auth.showMessage(
                user.tipo_usuario === 'profissional'
                    ? 'Aguardando confirmação de pagamento do cliente.'
                    : 'Efetue o pagamento para continuar a conversa.',
                'warning'
            );
            return;
        }
        
        console.log('📤 Tentando enviar mensagem:', message);
        console.log('🔍 Estado do WebSocket:', {
            ws: !!ws,
            readyState: ws ? ws.readyState : 'null',
            OPEN: WebSocket.OPEN
        });

        if (ws && ws.readyState === WebSocket.OPEN) {
            // Enviar mensagem via WebSocket
            ws.send(JSON.stringify({
                type: 'chat_message',
                conversationId: conversationId,
                message: message,
                senderId: user.id,
                receiverId: match.partner._id,
                roomId: roomId
            }));

            // Adicionar mensagem localmente
            addMessage(message, false);
            chatInput.value = '';
            
            console.log('✅ Mensagem enviada com sucesso');
        } else {
            console.error('❌ WebSocket não está conectado');
            auth.showMessage('Erro de conexão. Tentando reconectar...', 'error');
            
            // Tentar reconectar
            connectWebSocket();
        }
    }

    // Função para mostrar perfil completo
    async function showFullProfile() {
        try {
            console.log('🔍 Buscando perfil completo do usuário:', match.partner._id);
            console.log('🔗 URL da API:', `${auth.API_BASE_URL}/api/profissionais/match/${match.partner._id}`);
            
            const response = await fetch(`${auth.API_BASE_URL}/api/profissionais/match/${match.partner._id}`);
            console.log('📡 Status da resposta:', response.status, response.statusText);
            
            if (!response.ok) {
                const errorText = await response.text();
                console.error('❌ Erro na resposta:', errorText);
                throw new Error(`Erro ao carregar perfil: ${response.status}`);
            }
            
            const profileData = await response.json();
            console.log('📋 Dados do perfil completo:', profileData);
            
            // Verificar se é profissional
            if (profileData.tipo_usuario === 'profissional' && profileData.profissional) {
                modalBody.innerHTML = `
                    <div class="profile-full">
                        <div class="profile-header-full">
                            <img src="${profileData.profissional?.foto || 'https://via.placeholder.com/200'}" alt="Foto" class="profile-photo-full">
                            <div class="profile-info-full">
                                <h3>${profileData.nome}</h3>
                                <p class="profession">${profileData.profissional?.profissao || 'Profissional'}</p>
                                <p class="email">${profileData.email}</p>
                            </div>
                        </div>
                        
                        <div class="profile-section">
                            <h4><i class="fas fa-user"></i> Biografia</h4>
                            <p>${profileData.profissional?.biografia || 'Biografia não disponível.'}</p>
                        </div>
                        
                        <div class="profile-section">
                            <h4><i class="fas fa-certificate"></i> Especialidades</h4>
                            <div class="specialties">
                                ${profileData.profissional?.especialidades?.map(esp => 
                                    `<span class="specialty-tag">${esp.nome}</span>`
                                ).join('') || '<p>Nenhuma especialidade cadastrada.</p>'}
                            </div>
                        </div>
                        
                        <div class="profile-section">
                            <h4><i class="fas fa-map-marker-alt"></i> Local de Trabalho</h4>
                            <p>${profileData.profissional?.local_trabalho || 'Não especificado'}</p>
                        </div>
                        
                        <div class="profile-section">
                            <h4><i class="fas fa-briefcase"></i> Experiência Profissional</h4>
                            <p>${profileData.profissional?.experiencia || 'Experiência não especificada'}</p>
                        </div>
                        
                        <div class="profile-section">
                            <h4><i class="fas fa-award"></i> Certificados</h4>
                            <div class="certificates">
                                ${profileData.profissional?.certificados?.map(cert => 
                                    `<div class="certificate-item">
                                        <img src="${cert.foto}" alt="Certificado" class="certificate-image">
                                        <p class="certificate-name">${cert.nome}</p>
                                    </div>`
                                ).join('') || '<p>Nenhum certificado cadastrado.</p>'}
                            </div>
                        </div>
                    </div>
                `;
            } else {
                // Usuário comum
                modalBody.innerHTML = `
                    <div class="profile-full">
                        <div class="profile-header-full">
                            <img src="https://via.placeholder.com/200" alt="Foto" class="profile-photo-full">
                            <div class="profile-info-full">
                                <h3>${profileData.nome}</h3>
                                <p class="profession">Usuário</p>
                                <p class="email">${profileData.email}</p>
                            </div>
                        </div>
                        
                        <div class="profile-section">
                            <h4><i class="fas fa-info-circle"></i> Informações</h4>
                            <p>Este é um usuário comum da plataforma. Para ver dados profissionais, conecte-se com um profissional.</p>
                        </div>
                    </div>
                `;
            }
            
            profileModal.classList.remove('hidden');
            console.log('✅ Modal de perfil aberto com sucesso');
        } catch (error) {
            console.error('❌ Erro ao carregar perfil:', error);
            auth.showMessage('Erro ao carregar perfil completo', 'error');
        }
    }

    // Funções dos botões de ação
    function nextProfessional() {
        console.log('⏭️ Procurando próximo profissional...');
        auth.showMessage('Procurando próximo profissional...', 'info');
        
        // Limpar dados do match atual
        sessionStorage.removeItem('matchData');
        
        // Redirecionar para filtro
        setTimeout(() => {
            window.location.href = '/filtro';
        }, 1500);
    }

    function singleSessionPayment() {
        console.log('💳 Iniciando pagamento avulso...');
        auth.showMessage('Processando pagamento avulso...', 'info');
        
        // Simulação de pagamento (chat permanece bloqueado após o tempo expirar)
        setTimeout(() => {
            auth.showMessage('Pagamento confirmado.', 'success');

            // Apenas manter os botões de ação disponíveis
            if (nextButton) nextButton.style.display = 'block';
            if (singleSessionButton) singleSessionButton.style.display = 'block';
            if (monthlySubscriptionButton) monthlySubscriptionButton.style.display = 'block';
        }, 1000);
    }

    function monthlySubscription() {
        console.log('📅 Iniciando assinatura mensal...');
        auth.showMessage('Processando assinatura mensal...', 'info');
        
        // Simulação de pagamento (chat permanece bloqueado após o tempo expirar)
        setTimeout(() => {
            auth.showMessage('Assinatura confirmada.', 'success');

            // Apenas manter os botões de ação disponíveis
            if (nextButton) nextButton.style.display = 'block';
            if (singleSessionButton) singleSessionButton.style.display = 'block';
            if (monthlySubscriptionButton) monthlySubscriptionButton.style.display = 'block';
        }, 1000);
    }

    // Event listeners
    document.getElementById('open-chat').addEventListener('click', () => {
        if (timeExpired) return;
        console.log('💬 Abrindo chat...');
        chatScreen.classList.remove('hidden');
        chatInput.focus();
    });

    document.getElementById('close-chat').addEventListener('click', () => {
        console.log('❌ Fechando chat...');
        chatScreen.classList.add('hidden');
    });

    document.getElementById('view-profile').addEventListener('click', () => {
        if (timeExpired) return;
        console.log('👤 Abrindo perfil completo...');
        console.log('🔍 Elementos DOM:', {
            profileModal: !!profileModal,
            modalBody: !!modalBody,
            partnerId: match.partner._id
        });
        showFullProfile();
    });

    document.getElementById('close-modal').addEventListener('click', () => {
        console.log('❌ Fechando modal...');
        profileModal.classList.add('hidden');
    });

    // Fechar modal ao clicar fora
    profileModal.addEventListener('click', (e) => {
        if (e.target === profileModal) {
            console.log('❌ Fechando modal (clique fora)...');
            profileModal.classList.add('hidden');
        }
    });

    // Event listeners dos novos botões
    if (nextButton) {
        nextButton.addEventListener('click', nextProfessional);
    }

    if (singleSessionButton) {
        singleSessionButton.addEventListener('click', singleSessionPayment);
    }

    if (monthlySubscriptionButton) {
        monthlySubscriptionButton.addEventListener('click', monthlySubscription);
    }

    sendButton.addEventListener('click', sendMessage);

    chatInput.addEventListener('keypress', (e) => {
        if (e.key === 'Enter' && !e.shiftKey) {
            e.preventDefault();
            sendMessage();
        }
    });



    // Inicialização
    console.log('🚀 Iniciando tela de match...');
    loadPartnerData();
    setupButtons(); // Configurar botões baseado no tipo de usuário
    startTimer();
    connectWebSocket();

    // Limpar dados ao sair da página
    window.addEventListener('beforeunload', () => {
        clearInterval(timerInterval);
        if (ws) ws.close();
    });
});
