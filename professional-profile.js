document.addEventListener('DOMContentLoaded', () => {
    // Verificar se o usuário está logado
    if (!auth.isLoggedIn()) {
        window.location.href = '/';
        return;
    }

    const user = auth.getCurrentUser();
    console.log('👤 Usuário atual:', user);

    // Verificar se é profissional
    if (user.tipo_usuario !== 'profissional') {
        auth.showMessage('Apenas profissionais podem editar este perfil', 'warning');
        window.location.href = '/home';
        return;
    }

    // Elementos DOM
    const editButton = document.getElementById('edit-profile');
    const saveButton = document.getElementById('save-profile');
    const cancelButton = document.getElementById('cancel-edit');
    const profileForm = document.getElementById('profile-form');
    const profileDisplay = document.getElementById('profile-display');

    // Campos do formulário
    const nomeInput = document.getElementById('nome');
    const emailInput = document.getElementById('email');
    const profissaoInput = document.getElementById('profissao');
    const biografiaInput = document.getElementById('biografia');
    const localTrabalhoInput = document.getElementById('local_trabalho');
    const experienciaInput = document.getElementById('experiencia');
    const fotoInput = document.getElementById('foto');
    const certificadosInput = document.getElementById('certificados');
    const especialidadesInput = document.getElementById('especialidades');

    // Campos de exibição
    const nomeDisplay = document.getElementById('nome-display');
    const emailDisplay = document.getElementById('email-display');
    const profissaoDisplay = document.getElementById('profissao-display');
    const biografiaDisplay = document.getElementById('biografia-display');
    const localTrabalhoDisplay = document.getElementById('local_trabalho-display');
    const experienciaDisplay = document.getElementById('experiencia-display');
    const fotoDisplay = document.getElementById('foto-display');
    const certificadosDisplay = document.getElementById('certificados-display');
    const especialidadesDisplay = document.getElementById('especialidades-display');

    let isEditing = false;

    // Carregar dados do perfil
    async function loadProfile() {
        try {
            console.log('🔍 Carregando perfil do profissional...');
            
            const response = await fetch(`${auth.API_BASE_URL}/api/usuarios/perfil/${user.id}`, {
                headers: {
                    'Authorization': `Bearer ${localStorage.getItem('token')}`
                }
            });

            if (!response.ok) throw new Error('Erro ao carregar perfil');

            const profileData = await response.json();
            console.log('📋 Dados do perfil:', profileData);

            // Preencher campos de exibição
            nomeDisplay.textContent = profileData.nome || 'Não informado';
            emailDisplay.textContent = profileData.email || 'Não informado';
            profissaoDisplay.textContent = profileData.profissional?.profissao || 'Não informado';
            biografiaDisplay.textContent = profileData.profissional?.biografia || 'Biografia não informada.';
            localTrabalhoDisplay.textContent = profileData.profissional?.local_trabalho || 'Não informado';
            experienciaDisplay.textContent = profileData.profissional?.experiencia || 'Não informado';
            
            if (profileData.profissional?.foto) {
                fotoDisplay.src = profileData.profissional.foto;
                fotoDisplay.style.display = 'block';
            } else {
                fotoDisplay.style.display = 'none';
            }

            // Exibir especialidades
            if (profileData.profissional?.especialidades?.length > 0) {
                especialidadesDisplay.innerHTML = profileData.profissional.especialidades.map(esp => 
                    `<span class="specialty-tag">${esp.nome}</span>`
                ).join('');
            } else {
                especialidadesDisplay.innerHTML = '<p>Nenhuma especialidade cadastrada.</p>';
            }

            // Exibir certificados
            if (profileData.profissional?.certificados?.length > 0) {
                certificadosDisplay.innerHTML = profileData.profissional.certificados.map(cert => `
                    <div class="certificate-item">
                        <img src="${cert.foto}" alt="${cert.nome}" class="certificate-image">
                        <p class="certificate-name">${cert.nome}</p>
                    </div>
                `).join('');
            } else {
                certificadosDisplay.innerHTML = '<p>Nenhum certificado cadastrado.</p>';
            }

            // Preencher campos do formulário
            nomeInput.value = profileData.nome || '';
            emailInput.value = profileData.email || '';
            profissaoInput.value = profileData.profissional?.profissao || '';
            biografiaInput.value = profileData.profissional?.biografia || '';
            localTrabalhoInput.value = profileData.profissional?.local_trabalho || '';
            experienciaInput.value = profileData.profissional?.experiencia || '';
            especialidadesInput.value = profileData.profissional?.especialidades?.map(esp => esp.nome).join(', ') || '';

            console.log('✅ Perfil carregado com sucesso');
        } catch (error) {
            console.error('❌ Erro ao carregar perfil:', error);
            auth.showMessage('Erro ao carregar perfil', 'error');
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
            saveButton.style.display = 'block';
            cancelButton.style.display = 'block';
            
            console.log('✏️ Modo de edição ativado');
        } else {
            // Modo de exibição
            profileDisplay.style.display = 'block';
            profileForm.style.display = 'none';
            editButton.style.display = 'block';
            saveButton.style.display = 'none';
            cancelButton.style.display = 'none';
            
            console.log('👁️ Modo de exibição ativado');
        }
    }

    // Salvar perfil
    async function saveProfile() {
        try {
            console.log('💾 Salvando perfil profissional...');
            
            // Processar especialidades
            const especialidadesArray = especialidadesInput.value
                .split(',')
                .map(esp => esp.trim())
                .filter(esp => esp.length > 0)
                .map(esp => ({ nome: esp }));

            const formData = {
                nome: nomeInput.value.trim(),
                email: emailInput.value.trim(),
                profissional: {
                    profissao: profissaoInput.value.trim(),
                    biografia: biografiaInput.value.trim(),
                    local_trabalho: localTrabalhoInput.value.trim(),
                    experiencia: experienciaInput.value.trim(),
                    especialidades: especialidadesArray
                }
            };

            // Processar foto se fornecida
            if (fotoInput.files.length > 0) {
                const fotoFile = fotoInput.files[0];
                // Aqui você pode implementar upload de imagem
                // Por enquanto, vamos usar um placeholder
                formData.profissional.foto = 'https://via.placeholder.com/200';
            }

            // Processar certificados se fornecidos
            if (certificadosInput.files.length > 0) {
                const certificadoFiles = Array.from(certificadosInput.files);
                formData.profissional.certificados = certificadoFiles.map(file => ({
                    nome: file.name,
                    foto: 'https://via.placeholder.com/150',
                    data_emissao: new Date()
                }));
            }

            const response = await fetch(`${auth.API_BASE_URL}/api/usuarios/perfil/${user.id}`, {
                method: 'PUT',
                headers: {
                    'Content-Type': 'application/json',
                    'Authorization': `Bearer ${localStorage.getItem('token')}`
                },
                body: JSON.stringify(formData)
            });

            if (!response.ok) throw new Error('Erro ao salvar perfil');

            const updatedProfile = await response.json();
            console.log('✅ Perfil atualizado:', updatedProfile);

            // Atualizar dados do usuário no localStorage
            const currentUser = JSON.parse(localStorage.getItem('user'));
            currentUser.nome = updatedProfile.nome;
            currentUser.email = updatedProfile.email;
            if (updatedProfile.profissional) {
                currentUser.profissional = updatedProfile.profissional;
            }
            localStorage.setItem('user', JSON.stringify(currentUser));

            auth.showMessage('Perfil atualizado com sucesso!', 'success');
            
            // Recarregar perfil e voltar ao modo de exibição
            await loadProfile();
            toggleEditMode();
            
        } catch (error) {
            console.error('❌ Erro ao salvar perfil:', error);
            auth.showMessage('Erro ao salvar perfil', 'error');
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
    console.log('🚀 Iniciando gerenciamento de perfil profissional...');
    loadProfile();
});
