document.addEventListener('DOMContentLoaded', () => {
    // Verificar se o usuário está logado
    if (!auth.requireAuth()) {
        return; // Redirecionamento já foi feito
    }

    const user = auth.getCurrentUser();
    console.log('👤 Usuário atual:', user);

    // Elementos DOM
    const editButton = document.getElementById('edit-profile');
    const saveButton = document.getElementById('save-profile');
    const cancelButton = document.getElementById('cancel-edit');
    const profileForm = document.getElementById('profile-form');
    const profileDisplay = document.getElementById('profile-display');
    const profissionalForm = document.getElementById('profissional-form');
    const profissionalInfoDisplay = document.getElementById('profissional-info-display');
    const certificadosDisplaySection = document.getElementById('certificados-display-section');

    // Campos do formulário
    const nomeInput = document.getElementById('nome');
    const emailInput = document.getElementById('email');
    const biografiaInput = document.getElementById('biografia');
    const fotoInput = document.getElementById('foto');
    const profissaoInput = document.getElementById('profissao');
    const areaAtuacaoInput = document.getElementById('area_atuacao');
    const experienciaInput = document.getElementById('experiencia');
    const localTrabalhoInput = document.getElementById('local_trabalho');
    const localEstudoInput = document.getElementById('local_estudo');
    const certificadosInput = document.getElementById('certificados');

    // Campos de exibição
    const userName = document.getElementById('userName');
    const userType = document.getElementById('userType');
    const profilePhotoDisplay = document.getElementById('profile-photo-display');
    const nomeDisplay = document.getElementById('nome-display');
    const emailDisplay = document.getElementById('email-display');
    const biografiaDisplay = document.getElementById('biografia-display');
    const profissaoDisplay = document.getElementById('profissao-display');
    const areaAtuacaoDisplay = document.getElementById('area-atuacao-display');
    const experienciaDisplay = document.getElementById('experiencia-display');
    const localTrabalhoDisplay = document.getElementById('local-trabalho-display');
    const localEstudoDisplay = document.getElementById('local-estudo-display');
    const certificadosDisplay = document.getElementById('certificados-display');

    let isEditing = false;
    let currentProfileData = null;

    // Configurar logout
    document.getElementById('logoutBtn').addEventListener('click', (e) => {
        e.preventDefault();
        auth.logout();
    });

    // Carregar dados do perfil
    async function loadProfile() {
        try {
            console.log('🔍 Carregando perfil do usuário...');
            
            // Verificar se o usuário tem ID válido
            if (!user || !user.id) {
                console.error('❌ ID do usuário inválido:', user);
                auth.showMessage('Erro: ID do usuário inválido', 'error');
                return;
            }

            const response = await fetch(`${auth.API_BASE_URL}/api/usuarios/perfil/${user.id}`, {
                method: 'GET',
                headers: {
                    'Content-Type': 'application/json'
                }
            });

            if (!response.ok) {
                const errorData = await response.json().catch(() => ({}));
                throw new Error(errorData.error || `Erro HTTP: ${response.status}`);
            }

            const profileData = await response.json();
            currentProfileData = profileData;
            console.log('📋 Dados do perfil carregados:', profileData);

            // Configurar interface baseada no tipo de usuário
            configureUserInterface(profileData);

            // Preencher campos de exibição
            fillDisplayFields(profileData);

            // Preencher campos do formulário
            fillFormFields(profileData);

            console.log('✅ Perfil carregado com sucesso');
        } catch (error) {
            console.error('❌ Erro ao carregar perfil:', error);
            auth.showMessage(`Erro ao carregar perfil: ${error.message}`, 'error');
            
            // Mostrar dados básicos do localStorage como fallback
            if (user) {
                fillDisplayFields({
                    nome: user.nome || 'Nome não disponível',
                    email: user.email || 'Email não disponível',
                    tipo_usuario: user.tipo_usuario || 'comum',
                    biografia: 'Biografia não disponível',
                    foto: user.foto || 'assets/images/profile-placeholder.png'
                });
            }
        }
    }

    // Configurar interface baseada no tipo de usuário
    function configureUserInterface(profileData) {
        const isProfessional = profileData.tipo_usuario === 'profissional';
        
        // Configurar tipo de usuário
        userType.textContent = isProfessional ? 'Profissional' : 'Usuário Comum';
        
        // Mostrar/ocultar seções profissionais
        if (isProfessional) {
            profissionalInfoDisplay.style.display = 'block';
            certificadosDisplaySection.style.display = 'block';
            if (isEditing) {
                profissionalForm.style.display = 'block';
            }
        } else {
            profissionalInfoDisplay.style.display = 'none';
            certificadosDisplaySection.style.display = 'none';
            if (isEditing) {
                profissionalForm.style.display = 'none';
            }
        }
    }

    // Preencher campos de exibição
    function fillDisplayFields(profileData) {
        // Informações básicas
        userName.textContent = profileData.nome || 'Nome não informado';
        nomeDisplay.textContent = profileData.nome || 'Não informado';
        emailDisplay.textContent = profileData.email || 'Não informado';
        biografiaDisplay.textContent = profileData.biografia || 'Biografia não informada.';

        // Foto de perfil
        if (profileData.foto && profileData.foto !== 'undefined') {
            profilePhotoDisplay.src = profileData.foto;
        } else {
            profilePhotoDisplay.src = 'assets/images/profile-placeholder.png';
        }

        // Informações profissionais (apenas para profissionais)
        if (profileData.tipo_usuario === 'profissional' && profileData.profissional) {
            const prof = profileData.profissional;
            
            profissaoDisplay.textContent = prof.profissao || 'Não informado';
            areaAtuacaoDisplay.textContent = prof.area_atuacao || 'Não informado';
            experienciaDisplay.textContent = prof.experiencia || 'Não informado';
            localTrabalhoDisplay.textContent = prof.local_trabalho || 'Não informado';
            localEstudoDisplay.textContent = prof.local_estudo || 'Não informado';

            // Exibir certificados
            displayCertificates(prof.certificados);
        } else if (profileData.tipo_usuario === 'profissional') {
            // Usuário é profissional mas não tem dados profissionais
            profissaoDisplay.textContent = 'Não informado';
            areaAtuacaoDisplay.textContent = 'Não informado';
            experienciaDisplay.textContent = 'Não informado';
            localTrabalhoDisplay.textContent = 'Não informado';
            localEstudoDisplay.textContent = 'Não informado';
            
            // Mostrar mensagem de certificados
            displayCertificates([]);
        }
    }

    // Exibir certificados
    function displayCertificates(certificados) {
        if (certificados && Array.isArray(certificados) && certificados.length > 0) {
            certificadosDisplay.innerHTML = certificados.map(cert => `
                <div class="bg-gray-50 rounded-lg p-4 border border-gray-200">
                    <img src="${cert.foto || 'assets/images/certificado-default.jpg'}" 
                         alt="${cert.nome || 'Certificado'}" 
                         class="w-full h-32 object-cover rounded-lg mb-2"
                         onerror="this.src='assets/images/certificado-default.jpg'">
                    <p class="text-sm font-medium text-gray-800">${cert.nome || 'Certificado'}</p>
                    ${cert.data_emissao ? `<p class="text-xs text-gray-500">${new Date(cert.data_emissao).toLocaleDateString('pt-BR')}</p>` : ''}
                </div>
            `).join('');
        } else {
            certificadosDisplay.innerHTML = `
                <div class="col-span-full text-center py-8">
                    <i class="fas fa-certificate text-4xl text-gray-300 mb-4"></i>
                    <p class="text-gray-500">Nenhum certificado cadastrado.</p>
                    <p class="text-sm text-gray-400 mt-2">Adicione seus certificados para destacar suas qualificações.</p>
                </div>
            `;
        }
    }

    // Preencher campos do formulário
    function fillFormFields(profileData) {
        // Informações básicas
        nomeInput.value = profileData.nome || '';
        emailInput.value = profileData.email || '';
        biografiaInput.value = profileData.biografia || '';

        // Informações profissionais (apenas para profissionais)
        if (profileData.tipo_usuario === 'profissional' && profileData.profissional) {
            const prof = profileData.profissional;
            
            profissaoInput.value = prof.profissao || '';
            areaAtuacaoInput.value = prof.area_atuacao || '';
            experienciaInput.value = prof.experiencia || '';
            localTrabalhoInput.value = prof.local_trabalho || '';
            localEstudoInput.value = prof.local_estudo || '';
        } else if (profileData.tipo_usuario === 'profissional') {
            // Limpar campos profissionais
            profissaoInput.value = '';
            areaAtuacaoInput.value = '';
            experienciaInput.value = '';
            localTrabalhoInput.value = '';
            localEstudoInput.value = '';
        }
    }

    // Alternar entre modo de exibição e edição
    function toggleEditMode() {
        isEditing = !isEditing;
        
        if (isEditing) {
            // Modo de edição
            profileDisplay.style.display = 'none';
            profileForm.style.display = 'block';
            editButton.style.display = 'none';
            saveButton.style.display = 'inline-flex';
            cancelButton.style.display = 'inline-flex';
            
            // Mostrar campos profissionais se for profissional
            if (currentProfileData && currentProfileData.tipo_usuario === 'profissional') {
                profissionalForm.style.display = 'block';
            }
            
            console.log('✏️ Modo de edição ativado');
        } else {
            // Modo de exibição
            profileDisplay.style.display = 'block';
            profileForm.style.display = 'none';
            editButton.style.display = 'inline-flex';
            saveButton.style.display = 'none';
            cancelButton.style.display = 'none';
            
            console.log('👁️ Modo de exibição ativado');
        }
    }

    // Validar formulário
    function validateForm() {
        const nome = nomeInput.value.trim();
        const email = emailInput.value.trim();
        
        if (!nome) {
            auth.showMessage('Nome é obrigatório', 'error');
            return false;
        }
        
        if (!email) {
            auth.showMessage('Email é obrigatório', 'error');
            return false;
        }
        
        // Validar formato de email
        const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
        if (!emailRegex.test(email)) {
            auth.showMessage('Email inválido', 'error');
            return false;
        }
        
        return true;
    }

    // Processar upload de imagens
    async function processImageUpload(file) {
        return new Promise((resolve) => {
            const reader = new FileReader();
            reader.onload = (e) => {
                resolve(e.target.result); // Retorna base64
            };
            reader.readAsDataURL(file);
        });
    }

    // Salvar perfil
    async function saveProfile() {
        try {
            console.log('💾 Salvando perfil...');
            
            if (!validateForm()) {
                return;
            }

            const formData = {
                nome: nomeInput.value.trim(),
                email: emailInput.value.trim(),
                biografia: biografiaInput.value.trim()
            };

            // Processar foto se fornecida
            if (fotoInput.files.length > 0) {
                const fotoFile = fotoInput.files[0];
                formData.foto = await processImageUpload(fotoFile);
            }

            // Adicionar dados profissionais se for profissional
            if (currentProfileData && currentProfileData.tipo_usuario === 'profissional') {
                formData.profissional = {
                    profissao: profissaoInput.value.trim(),
                    area_atuacao: areaAtuacaoInput.value.trim(),
                    experiencia: experienciaInput.value.trim(),
                    local_trabalho: localTrabalhoInput.value.trim(),
                    local_estudo: localEstudoInput.value.trim()
                };

                // Processar certificados se fornecidos
                if (certificadosInput.files.length > 0) {
                    const certificadoFiles = Array.from(certificadosInput.files);
                    const certificados = [];
                    
                    for (const file of certificadoFiles) {
                        const foto = await processImageUpload(file);
                        certificados.push({
                            nome: file.name.replace(/\.[^/.]+$/, ""), // Remove extensão
                            foto: foto,
                            data_emissao: new Date()
                        });
                    }
                    
                    formData.profissional.certificados = certificados;
                }
            }

            console.log('📤 Enviando dados:', formData);

            const response = await fetch(`${auth.API_BASE_URL}/api/usuarios/perfil/${user.id}`, {
                method: 'PUT',
                headers: {
                    'Content-Type': 'application/json'
                },
                body: JSON.stringify(formData)
            });

            if (!response.ok) {
                const errorData = await response.json().catch(() => ({}));
                throw new Error(errorData.error || `Erro HTTP: ${response.status}`);
            }

            const updatedProfile = await response.json();
            console.log('✅ Perfil atualizado:', updatedProfile);

            // Atualizar dados do usuário no localStorage
            const currentUser = JSON.parse(localStorage.getItem('user'));
            currentUser.nome = updatedProfile.nome;
            currentUser.email = updatedProfile.email;
            localStorage.setItem('user', JSON.stringify(currentUser));

            auth.showMessage('Perfil atualizado com sucesso!', 'success');
            
            // Recarregar perfil e voltar ao modo de exibição
            await loadProfile();
            toggleEditMode();
            
        } catch (error) {
            console.error('❌ Erro ao salvar perfil:', error);
            auth.showMessage(`Erro ao salvar perfil: ${error.message}`, 'error');
        }
    }

    // Event listeners
    if (editButton) {
        editButton.addEventListener('click', toggleEditMode);
    }

    if (saveButton) {
        saveButton.addEventListener('click', saveProfile);
    }

    if (cancelButton) {
        cancelButton.addEventListener('click', () => {
            toggleEditMode();
            loadProfile(); // Recarregar dados originais
        });
    }

    // Inicialização
    console.log('🚀 Iniciando gerenciamento de perfil...');
    loadProfile();
});
