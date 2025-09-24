require('dotenv').config();
const express = require('express');
const mongoose = require('mongoose');
const cors = require('cors');
const path = require('path');
const http = require('http');
const WebSocket = require('ws');
const bcrypt = require('bcrypt');
const session = require('express-session');
const passport = require('passport');
const GoogleStrategy = require('passport-google-oauth20').Strategy;
const FacebookStrategy = require('passport-facebook').Strategy;
const jwt = require('jsonwebtoken');

const app = express();
const server = http.createServer(app);
const wss = new WebSocket.Server({ server });

const PORT = process.env.PORT || 3000;
const uri = process.env.MONGODB_URI || "mongodb+srv://Dan:gggggggg@workup.h2wilro.mongodb.net/";

mongoose.connect(uri)
.then(() => {
    console.log('✅ Conectado ao MongoDB com sucesso!');
})
.catch(err => {
    console.error('❌ Erro de conexão com o MongoDB:', err);
});

//              Esquemas Mongoose

const profissionalSchema = new mongoose.Schema({
    profissao: { type: String, required: true },
    biografia: String,
    foto: String,
    local_trabalho: String,
    local_estudo: String,
    experiencia: String,
    area_atuacao: String,
    especialidades: [{ nome: String }],
    certificados: [{ 
        nome: String, 
        foto: String,
        data_emissao: Date
    }]
});

const usuarioSchema = new mongoose.Schema({
    nome: { type: String, required: true },
    email: { type: String, required: true, unique: true },
    senha: { type: String, required: false }, // Não obrigatório para OAuth
    cpf: { type: String, unique: true, sparse: true },
    tipo_usuario: { type: String, enum: ['comum', 'profissional'], default: 'comum' },
    data_cadastro: { type: Date, default: Date.now },
    biografia: String,
    foto: String,
    profissional: profissionalSchema,
    // Campos OAuth
    oauth_provider: { type: String, enum: ['google', 'facebook', 'local'], default: 'local' },
    oauth_id: { type: String },
    first_login: { type: Boolean, default: true },
    account_type_selected: { type: Boolean, default: false }
});

const mensagemSchema = new mongoose.Schema({
    conversa_id: { type: mongoose.Schema.Types.ObjectId, ref: 'Conversa', required: true },
    remetente_id: { type: mongoose.Schema.Types.ObjectId, ref: 'Usuario', required: true },
    conteudo: { type: String, required: true },
    data_envio: { type: Date, default: Date.now },
    status: { type: String, enum: ['enviada', 'recebida', 'lida'], default: 'enviada' }
});

const conversaSchema = new mongoose.Schema({
    participantes: [{ type: mongoose.Schema.Types.ObjectId, ref: 'Usuario' }],
    data_criacao: { type: Date, default: Date.now }
});

const Usuario = mongoose.model('Usuario', usuarioSchema);
const Conversa = mongoose.model('Conversa', conversaSchema);
const Mensagem = mongoose.model('Mensagem', mensagemSchema);

//                Middleware 
const corsOptions = {
    origin: true,
    methods: ['GET', 'POST', 'PUT', 'DELETE', 'OPTIONS'],
    allowedHeaders: ['Content-Type', 'Authorization'],
    optionsSuccessStatus: 200
};

app.use(cors(corsOptions));
app.use(express.json({ limit: '10mb' }));
app.use(express.urlencoded({ extended: true, limit: '10mb' }));

// Configuração de sessão
app.use(session({
    secret: process.env.SESSION_SECRET || 'workup_session_secret_2024',
    resave: false,
    saveUninitialized: false,
    cookie: {
        secure: process.env.NODE_ENV === 'production',
        maxAge: 24 * 60 * 60 * 1000 // 24 horas
    }
}));

// Inicializar Passport
app.use(passport.initialize());
app.use(passport.session());

// Servir arquivos estáticos da pasta correta de views
app.use(express.static(path.join(__dirname, 'view')));

//                Configuração OAuth com Passport 

// Serialização do usuário para sessão
passport.serializeUser((user, done) => {
    done(null, user._id);
});

passport.deserializeUser(async (id, done) => {
    try {
        const user = await Usuario.findById(id);
        done(null, user);
    } catch (error) {
        done(error, null);
    }
});

// Estratégia Google OAuth
passport.use(new GoogleStrategy({
    clientID: process.env.GOOGLE_CLIENT_ID,
    clientSecret: process.env.GOOGLE_CLIENT_SECRET,
    callbackURL: "http://localhost:3000/api/auth/google/callback"
}, async (accessToken, refreshToken, profile, done) => {
    try {
        console.log('🔍 Google OAuth - Perfil recebido:', {
            id: profile.id,
            name: profile.displayName,
            email: profile.emails?.[0]?.value
        });

        // Verificar se usuário já existe
        let user = await Usuario.findOne({ 
            $or: [
                { oauth_id: profile.id, oauth_provider: 'google' },
                { email: profile.emails[0].value }
            ]
        });

        if (user) {
            // Usuário existente - atualizar dados OAuth se necessário
            if (!user.oauth_id) {
                user.oauth_id = profile.id;
                user.oauth_provider = 'google';
                await user.save();
            }
            console.log('✅ Usuário existente encontrado:', user.email);
            return done(null, user);
        }

        // Criar novo usuário temporário (será completado na página contas.html)
        const tempUserData = {
            _id: profile.id, // Adicionar _id para compatibilidade com serializeUser
            id: profile.id,
            nome: profile.displayName,
            name: profile.displayName,
            email: profile.emails[0].value,
            foto: profile.photos?.[0]?.value,
            provider: 'google',
            first_login: true
        };

        console.log('✅ Novo usuário Google - dados temporários criados');
        return done(null, tempUserData);

    } catch (error) {
        console.error('❌ Erro na estratégia Google:', error);
        return done(error, null);
    }
}));

// Estratégia Facebook OAuth
passport.use(new FacebookStrategy({
    clientID: process.env.FACEBOOK_APP_ID,
    clientSecret: process.env.FACEBOOK_APP_SECRET,
    callbackURL: "/api/auth/facebook/callback",
    profileFields: ['id', 'displayName', 'photos', 'email']
}, async (accessToken, refreshToken, profile, done) => {
    try {
        console.log('🔍 Facebook OAuth - Perfil recebido:', {
            id: profile.id,
            name: profile.displayName,
            email: profile.emails?.[0]?.value
        });

        // Verificar se usuário já existe
        let user = await Usuario.findOne({ 
            $or: [
                { oauth_id: profile.id, oauth_provider: 'facebook' },
                { email: profile.emails?.[0]?.value }
            ]
        });

        if (user) {
            // Usuário existente - atualizar dados OAuth se necessário
            if (!user.oauth_id) {
                user.oauth_id = profile.id;
                user.oauth_provider = 'facebook';
                await user.save();
            }
            console.log('✅ Usuário existente encontrado:', user.email);
            return done(null, user);
        }

        // Criar novo usuário temporário (será completado na página contas.html)
        const tempUserData = {
            _id: profile.id, // Adicionar _id para compatibilidade com serializeUser
            id: profile.id,
            nome: profile.displayName,
            name: profile.displayName,
            email: profile.emails?.[0]?.value,
            foto: profile.photos?.[0]?.value,
            provider: 'facebook',
            first_login: true
        };

        console.log('✅ Novo usuário Facebook - dados temporários criados');
        return done(null, tempUserData);

    } catch (error) {
        console.error('❌ Erro na estratégia Facebook:', error);
        return done(error, null);
    }
}));

//          Rotas de Páginas 
app.get('/', (req, res) => {
    res.sendFile(path.join(__dirname, 'view', 'index.html'));
});

app.get('/cadastro', (req, res) => {
    res.sendFile(path.join(__dirname, 'view', 'cadastro.html'));
});

app.get('/home', (req, res) => {
    res.sendFile(path.join(__dirname, 'view', 'Home.html'));
});

app.get('/mensagens', (req, res) => {
    res.sendFile(path.join(__dirname, 'view', 'mensagens.html'));
});

app.get('/perfil', (req, res) => {
    res.sendFile(path.join(__dirname, 'view', 'perfil.html'));
});

app.get('/configuracoes', (req, res) => {
    res.sendFile(path.join(__dirname, 'view', 'configuracoes.html'));
});

app.get('/match', (req, res) => {
    res.sendFile(path.join(__dirname, 'view', 'MATCH.html'));
});

app.get('/contas', (req, res) => {
    res.sendFile(path.join(__dirname, 'view', 'contas.html'));
});

//     Rotas OAuth 

// Iniciar autenticação Google
app.get('/api/auth/google', passport.authenticate('google', {
    scope: ['profile', 'email']
}));

// Callback Google
app.get('/api/auth/google/callback', 
    passport.authenticate('google', { failureRedirect: '/?error=oauth_failed' }),
    (req, res) => {
        try {
            console.log('🔍 Google callback - usuário:', req.user);
            
            // Se é usuário existente (tem _id), redirecionar para home
            if (req.user._id) {
                console.log('✅ Usuário existente encontrado, redirecionando para home');
                return res.redirect('/home');
            }
            
            // Se é novo usuário (sem _id), ir para seleção de conta
            if (!req.user._id) {
                console.log('✅ Novo usuário, redirecionando para seleção de conta');
                return res.redirect('/contas');
            }
            
            // Fallback para home
            res.redirect('/home');
            
        } catch (error) {
            console.error('❌ Erro no callback Google:', error);
            res.redirect('/?error=oauth_callback_error');
        }
    }
);

// Iniciar autenticação Facebook
app.get('/api/auth/facebook', passport.authenticate('facebook', {
    scope: ['email']
}));

// Callback Facebook
app.get('/api/auth/facebook/callback',
    passport.authenticate('facebook', { failureRedirect: '/index.html?error=oauth_failed' }),
    (req, res) => {
        try {
            console.log('🔍 Facebook callback - usuário:', req.user);
            
            // Se é usuário existente com account_type_selected, redirecionar para home
            if (req.user._id && req.user.account_type_selected) {
                console.log('✅ Usuário existente com tipo de conta definido, redirecionando para home');
                return res.redirect('/home');
            }
            
            // Se é novo usuário ou não selecionou tipo de conta, ir para contas.html
            if (req.user.first_login || !req.user._id) {
                console.log('✅ Novo usuário ou primeiro login, redirecionando para seleção de conta');
                return res.redirect('/oauth-success?provider=facebook');
            }
            
            // Fallback para home
            res.redirect('/home');
            
        } catch (error) {
            console.error('❌ Erro no callback Facebook:', error);
            res.redirect('/index.html?error=oauth_callback_error');
        }
    }
);

// Página de sucesso OAuth (intermediária)
app.get('/oauth-success', (req, res) => {
    const provider = req.query.provider;
    const user = req.user;
    
    if (!user) {
        return res.redirect('/index.html?error=no_user_data');
    }
    
    // Criar página HTML que armazena dados temporários e redireciona
    const html = `
    <!DOCTYPE html>
    <html>
    <head>
        <title>Redirecionando...</title>
        <style>
            body { font-family: Arial, sans-serif; display: flex; justify-content: center; align-items: center; height: 100vh; margin: 0; background: #f5f5f5; }
            .loading { text-align: center; }
            .spinner { border: 4px solid #f3f3f3; border-top: 4px solid #3498db; border-radius: 50%; width: 40px; height: 40px; animation: spin 2s linear infinite; margin: 0 auto 20px; }
            @keyframes spin { 0% { transform: rotate(0deg); } 100% { transform: rotate(360deg); } }
        </style>
    </head>
    <body>
        <div class="loading">
            <div class="spinner"></div>
            <p>Configurando sua conta...</p>
        </div>
        <script>
            // Armazenar dados do usuário temporariamente
            sessionStorage.setItem('oauth_temp_data', JSON.stringify(${JSON.stringify(user)}));
            // Redirecionar para página de seleção de conta
            window.location.href = '/contas';
        </script>
    </body>
    </html>
    `;
    
    res.send(html);
});

// Completar registro OAuth com tipo de conta
app.post('/api/auth/oauth/complete', async (req, res) => {
    try {
        const { nome, email, foto, tipo_usuario, oauth_provider, oauth_id } = req.body;
        
        console.log('🔍 Completando registro OAuth:', { nome, email, tipo_usuario, oauth_provider });
        
        if (!nome || !email || !tipo_usuario || !oauth_provider || !oauth_id) {
            return res.status(400).json({
                message: 'Dados obrigatórios não fornecidos'
            });
        }
        
        // Verificar se usuário já existe
        let user = await Usuario.findOne({
            $or: [
                { oauth_id: oauth_id, oauth_provider: oauth_provider },
                { email: email }
            ]
        });
        
        if (user) {
            // Atualizar usuário existente
            user.tipo_usuario = tipo_usuario;
            user.account_type_selected = true;
            user.first_login = false;
            if (foto) user.foto = foto;
            
            await user.save();
            console.log('✅ Usuário existente atualizado');
        } else {
            // Criar novo usuário
            const userData = {
                nome,
                email,
                foto: foto || null,
                tipo_usuario,
                oauth_provider,
                oauth_id,
                account_type_selected: true,
                first_login: false
            };
            
            // Se é profissional, criar estrutura básica
            if (tipo_usuario === 'profissional') {
                userData.profissional = {
                    profissao: 'Profissional',
                    area_atuacao: 'Área não especificada',
                    experiencia: 'Não informada',
                    local_trabalho: 'Não informado',
                    local_estudo: 'Não informado',
                    especialidades: [],
                    certificados: []
                };
            }
            
            user = await Usuario.create(userData);
            console.log('✅ Novo usuário criado:', user._id);
        }
        
        // Preparar dados para retorno (sem senha)
        const userResponse = {
            id: user._id,
            nome: user.nome,
            email: user.email,
            tipo_usuario: user.tipo_usuario,
            foto: user.foto,
            biografia: user.biografia,
            profissional: user.profissional,
            oauth_provider: user.oauth_provider
        };
        
        res.json({
            message: 'Conta configurada com sucesso!',
            user: userResponse
        });
        
    } catch (error) {
        console.error('❌ Erro ao completar registro OAuth:', error);
        res.status(500).json({
            message: 'Erro interno do servidor',
            error: process.env.NODE_ENV === 'development' ? error.message : undefined
        });
    }
});

// Logout
app.post('/api/auth/logout', (req, res) => {
    req.logout((err) => {
        if (err) {
            console.error('❌ Erro no logout:', err);
            return res.status(500).json({ message: 'Erro ao fazer logout' });
        }
        req.session.destroy((err) => {
            if (err) {
                console.error('❌ Erro ao destruir sessão:', err);
                return res.status(500).json({ message: 'Erro ao limpar sessão' });
            }
            res.clearCookie('connect.sid');
            res.json({ message: 'Logout realizado com sucesso' });
        });
    });
});

//            Rotas de API 

// Cadastro
app.post('/api/auth/register', async (req, res) => {
    try {
        const { nome, email, senha, cpf, tipo_usuario, profissao, especialidade } = req.body;
        
        console.log('🔍 Dados recebidos:', { nome, email, tipo_usuario });

        if (!nome || !email || !senha) {
            return res.status(400).json({ 
                message: 'Nome, email e senha são obrigatórios.' 
            });
        }

        // Verifica se email ou CPF já existem
        const existingUser = await Usuario.findOne({ 
            $or: [{ email: email }, { cpf: cpf }] 
        });
        
        if (existingUser) {
            return res.status(409).json({ 
                message: 'Email ou CPF já cadastrado.' 
            });
        }

        // Criptografa a senha
        const saltRounds = 10;
        const hashedPassword = await bcrypt.hash(senha, saltRounds);

        const novoUsuario = {
            nome,
            email,
            senha: hashedPassword,
            cpf,
            tipo_usuario: tipo_usuario || 'comum',
        };

        if (tipo_usuario === 'profissional' && profissao) {
            novoUsuario.profissional = {
                profissao,
                especialidades: especialidade ? [{ nome: especialidade }] : []
            };
        }

        const user = await Usuario.create(novoUsuario);
        console.log('✅ Usuário criado com sucesso:', user._id);

        res.status(201).json({ 
            message: 'Usuário cadastrado com sucesso!', 
            userId: user._id 
        });

    } catch (error) {
        console.error('❌ Erro no cadastro:', error);
        res.status(500).json({ 
            message: 'Erro interno no servidor ao tentar cadastrar usuário.',
            error: process.env.NODE_ENV === 'development' ? error.message : undefined
        });
    }
});

// Login
app.post('/api/auth/login', async (req, res) => {
    try {
        const { email, senha } = req.body;
        
        console.log('🔍 Tentativa de login:', { email, senha: senha ? '***' : 'undefined' });

        if (!email || !senha) {
            console.log('❌ Dados faltando:', { email: !!email, senha: !!senha });
            return res.status(400).json({ 
                message: 'Email e senha são obrigatórios.' 
            });
        }

        const user = await Usuario.findOne({ email: email });
        console.log('🔍 Usuário encontrado:', user ? 'Sim' : 'Não');

        if (!user) {
            console.log('❌ Usuário não encontrado para email:', email);
            return res.status(404).json({ 
                message: 'Usuário não encontrado.' 
            });
        }


        const senhaValida = await bcrypt.compare(senha, user.senha);
        console.log('🔍 Senha válida:', senhaValida);
        
        if (!senhaValida) {
            console.log('❌ Senha inválida para usuário:', user.email);
            return res.status(401).json({ 
                message: 'Credenciais inválidas.' 
            });
        }

        const userData = {
            id: user._id,
            nome: user.nome,
            email: user.email,
            tipo_usuario: user.tipo_usuario,
            foto: user.foto || null,
            biografia: user.biografia || null,
            profissional: user.profissional || null
        };

        console.log('✅ Login bem-sucedido para:', user.email);
        res.json({ 
            message: 'Login realizado com sucesso!', 
            user: userData 
        });

    } catch (error) {
        console.error('❌ Erro no login:', error);
        res.status(500).json({ 
            message: 'Erro interno no servidor ao tentar fazer login.',
            error: process.env.NODE_ENV === 'development' ? error.message : undefined
        });
    }
});

// Buscar dados do usuário atual (rota para resolver problema de carregamento)
app.get('/api/auth/me', async (req, res) => {
    try {
        // Verificar se há token de autenticação (implementar JWT se necessário)
        // Por enquanto, vamos usar um fallback baseado no email do usuário logado
        const { email } = req.query;
        
        if (!email) {
            return res.status(400).json({ 
                message: 'Email é obrigatório para buscar dados do usuário' 
            });
        }

        console.log('🔍 Buscando dados do usuário:', email);
        
        const user = await Usuario.findOne({ email: email })
            .select('-senha') // Não retornar a senha
            .populate('profissional');

        if (!user) {
            console.log('❌ Usuário não encontrado:', email);
            return res.status(404).json({ 
                message: 'Usuário não encontrado' 
            });
        }

        const userData = {
            id: user._id,
            nome: user.nome,
            email: user.email,
            tipo_usuario: user.tipo_usuario,
            foto: user.foto || null,
            biografia: user.biografia || null,
            profissional: user.profissional || null,
            data_cadastro: user.data_cadastro
        };

        console.log('✅ Dados do usuário encontrados:', user.nome);
        res.json({ 
            success: true,
            user: userData 
        });

    } catch (error) {
        console.error('❌ Erro ao buscar dados do usuário:', error);
        res.status(500).json({ 
            message: 'Erro interno no servidor ao buscar dados do usuário',
            error: process.env.NODE_ENV === 'development' ? error.message : undefined
        });
    }
});

// Buscar usuário por ID (para resolver problemas de perfis undefined)
app.get('/api/usuarios/:userId', async (req, res) => {
    try {
        const { userId } = req.params;
        
        if (!userId || userId === 'undefined' || userId === 'null') {
            return res.status(400).json({ 
                message: 'ID do usuário é obrigatório' 
            });
        }

        console.log('🔍 Buscando usuário por ID:', userId);
        
        const user = await Usuario.findById(userId)
            .select('-senha') // Não retornar a senha
            .populate('profissional');

        if (!user) {
            console.log('❌ Usuário não encontrado:', userId);
            return res.status(404).json({ 
                message: 'Usuário não encontrado' 
            });
        }

        const userData = {
            id: user._id,
            nome: user.nome,
            email: user.email,
            tipo_usuario: user.tipo_usuario,
            foto: user.foto || null,
            biografia: user.biografia || null,
            profissional: user.profissional || null,
            data_cadastro: user.data_cadastro
        };

        console.log('✅ Usuário encontrado:', user.nome);
        res.json(userData);

    } catch (error) {
        console.error('❌ Erro ao buscar usuário:', error);
        res.status(500).json({ 
            message: 'Erro interno no servidor ao buscar usuário',
            error: process.env.NODE_ENV === 'development' ? error.message : undefined
        });
    }
});

// Buscar profissionais (Home)
app.get('/api/profissionais/home', async (req, res) => {
    try {
        console.log('🔍 Buscando profissionais para home...');

        const profissionais = await Usuario.find({ tipo_usuario: 'profissional' })
            .sort({ data_cadastro: -1 })
            .limit(6)
            .select('nome email foto profissional.profissao profissional.area_atuacao profissional.especialidades profissional.biografia');

        console.log(`✅ Encontrados ${profissionais.length} profissionais:`, profissionais.map(p => ({
            nome: p.nome,
            profissao: p.profissional?.profissao,
            temFoto: !!p.foto,
            temEspecialidades: p.profissional?.especialidades?.length || 0
        })));

        res.json(profissionais);

    } catch (error) {
        console.error('❌ Erro ao buscar profissionais:', error);
        res.status(500).json({ 
            message: 'Erro interno no servidor ao buscar profissionais.' 
        });
    }
});

// Rota para filtro
app.get('/api/profissionais', async (req, res) => {
    try {
        const searchTerm = req.query.q;
        console.log('🔍 Buscando profissionais com filtro:', searchTerm || 'todos');

        let query = { tipo_usuario: 'profissional' };

        if (searchTerm) {
            const regexTerm = new RegExp(searchTerm, 'i');
            query = {
                tipo_usuario: 'profissional',
                $or: [
                    { 'nome': { $regex: regexTerm } },
                    { 'profissional.profissao': { $regex: regexTerm } },
                    { 'profissional.area_atuacao': { $regex: regexTerm } },
                    { 'profissional.especialidades.nome': { $regex: regexTerm } }
                ]
            };
        }

        const profissionais = await Usuario.find(query)
            .sort({ data_cadastro: -1 })
            .select('nome email foto profissional.profissao profissional.area_atuacao profissional.especialidades profissional.biografia');

        console.log(`✅ Encontrados ${profissionais.length} profissionais na busca:`, profissionais.map(p => ({
            nome: p.nome,
            profissao: p.profissional?.profissao,
            temFoto: !!p.foto,
            temEspecialidades: p.profissional?.especialidades?.length || 0
        })));

        res.json(profissionais);

    } catch (error) {
        console.error('❌ Erro ao buscar profissionais:', error);
        res.status(500).json({ 
            message: 'Erro interno no servidor ao buscar profissionais.' 
        });
    }
});

// Criar/buscar conversa
app.post('/api/conversas', async (req, res) => {
    try {
        const { participante1_id, participante2_id } = req.body;
        console.log('🔍 Verificando conversa existente entre:', participante1_id, 'e', participante2_id);

        // Validar IDs
        if (!participante1_id || !participante2_id) {
            console.log('❌ IDs de participantes inválidos');
            return res.status(400).json({ 
                error: 'IDs de participantes são obrigatórios' 
            });
        }

        // Verificar se os usuários existem
        const usuario1 = await Usuario.findById(participante1_id);
        const usuario2 = await Usuario.findById(participante2_id);
        
        if (!usuario1 || !usuario2) {
            console.log('❌ Um ou ambos os usuários não encontrados');
            return res.status(404).json({ 
                error: 'Um ou ambos os usuários não encontrados' 
            });
        }

        // Verificar se já existe uma conversa entre esses usuários
        const conversaExistente = await Conversa.findOne({
            participantes: { $all: [participante1_id, participante2_id] }
        });

        if (conversaExistente) {
            console.log('✅ Conversa existente encontrada:', conversaExistente._id);
            return res.json({ 
                conversa_id: conversaExistente._id,
                _id: conversaExistente._id,
                participantes: conversaExistente.participantes,
                data_criacao: conversaExistente.data_criacao
            });
        }

        console.log('✅ Criando nova conversa...');
        const novaConversa = new Conversa({
            participantes: [participante1_id, participante2_id]
        });

        await novaConversa.save();
        console.log('✅ Nova conversa criada:', novaConversa._id);
        
        res.status(201).json({ 
            conversa_id: novaConversa._id,
            _id: novaConversa._id,
            participantes: novaConversa.participantes,
            data_criacao: novaConversa.data_criacao
        });

    } catch (error) {
        console.error('❌ Erro ao criar conversa:', error);
        res.status(500).json({ error: 'Erro interno do servidor' });
    }
});

// Enviar mensagem
app.post('/api/mensagens', async (req, res) => {
    try {
        const { conversa_id, remetente_id, conteudo } = req.body;

        const novaMensagem = await Mensagem.create({
            conversa_id,
            remetente_id,
            conteudo
        });

        // Enviar mensagem via WebSocket para o destinatário
        const conversa = await Conversa.findById(conversa_id);
        if (conversa) {
            const destinatario_id = conversa.participantes.find(p => p.toString() !== remetente_id);

            const client = clients.get(destinatario_id.toString());
            if (client && client.readyState === WebSocket.OPEN) {
                client.send(JSON.stringify({
                    type: 'new_message',
                    conversa_id: conversa_id,
                    mensagem: novaMensagem
                }));
            }
        }

        res.status(201).json({ message_id: novaMensagem._id });

    } catch (error) {
        console.error('❌ Erro ao enviar mensagem:', error);
        res.status(500).json({ 
            message: 'Erro interno no servidor ao enviar mensagem.' 
        });
    }
});

// Buscar mensagens de uma conversa
app.get('/api/conversas/:conversaId/mensagens', async (req, res) => {
    try {
        const { conversaId } = req.params;
        console.log('🔍 Buscando mensagens para conversa:', conversaId);

        // Verificar se a conversa existe
        const conversa = await Conversa.findById(conversaId);
        if (!conversa) {
            console.log('❌ Conversa não encontrada:', conversaId);
            return res.status(404).json({ 
                message: 'Conversa não encontrada' 
            });
        }

        const mensagens = await Mensagem.find({ conversa_id: conversaId })
            .populate('remetente_id', 'nome email tipo_usuario')
            .sort({ data_envio: 1 });

        console.log(`✅ Encontradas ${mensagens.length} mensagens na conversa ${conversaId}`);

        // Formatar mensagens para o frontend
        const mensagensFormatadas = mensagens.map(m => ({
            _id: m._id,
            conversa_id: m.conversa_id,
            remetente_id: m.remetente_id._id || m.remetente_id,
            remetente_nome: m.remetente_id.nome || 'Usuário',
            conteudo: m.conteudo,
            data_envio: m.data_envio,
            status: m.status
        }));

        res.json(mensagensFormatadas);

    } catch (error) {
        console.error('❌ Erro ao buscar mensagens:', error);
        res.status(500).json({ 
            message: 'Erro interno no servidor ao buscar mensagens.' 
        });
    }
});

// Marcar mensagens como lidas
app.put('/api/conversas/:conversaId/mensagens/lidas', async (req, res) => {
    try {
        const { conversaId } = req.params;
        const { userId } = req.body;

        const result = await Mensagem.updateMany(
            { conversa_id: conversaId, remetente_id: { $ne: userId }, status: 'enviada' },
            { $set: { status: 'lida' } }
        );

        console.log('✅ Mensagens marcadas como lidas:', result.modifiedCount);

        res.json({
            message: 'Mensagens marcadas como lidas',
            mensagens_afetadas: result.modifiedCount
        });

    } catch (error) {
        console.error('❌ Erro ao marcar mensagens como lidas:', error);
        res.status(500).json({ 
            message: 'Erro interno no servidor ao marcar mensagens como lidas.' 
        });
    }
});

// Buscar conversas do usuário
app.get('/api/usuarios/:userId/conversas', async (req, res) => {
    try {
        const { userId } = req.params;
        console.log('🔍 Buscando conversas para usuário:', userId);

        const conversas = await Conversa.find({ participantes: userId })
            .populate('participantes', 'nome email tipo_usuario')
            .sort({ data_criacao: -1 });

        console.log(`📋 Encontradas ${conversas.length} conversas`);

        const conversasComNaoLidas = await Promise.all(
            conversas.map(async (c) => {
                const mensagensNaoLidas = await Mensagem.countDocuments({
                    conversa_id: c._id,
                    remetente_id: { $ne: userId },
                    status: 'enviada'
                });

                // Encontrar o outro participante (não o usuário atual)
                const outroParticipante = c.participantes.find(p => p._id.toString() !== userId);
                
                return {
                    id: c._id,
                    _id: c._id,
                    participantes: c.participantes,
                    participante1_id: c.participantes[0]?._id,
                    participante2_id: c.participantes[1]?._id,
                    participante1_nome: c.participantes[0]?.nome || 'Usuário',
                    participante2_nome: c.participantes[1]?.nome || 'Usuário',
                    outro_participante: outroParticipante?.nome || 'Usuário',
                    outro_participante_id: outroParticipante?._id,
                    data_criacao: c.data_criacao,
                    mensagens_nao_lidas: mensagensNaoLidas
                };
            })
        );

        console.log('✅ Conversas processadas:', conversasComNaoLidas.map(c => ({
            id: c.id,
            participante1: c.participante1_nome,
            participante2: c.participante2_nome,
            mensagens_nao_lidas: c.mensagens_nao_lidas
        })));

        res.json(conversasComNaoLidas);

    } catch (error) {
        console.error('❌ Erro ao buscar conversas:', error);
        res.status(500).json({ 
            message: 'Erro interno no servidor ao buscar conversas.' 
        });
    }
});

// Rota para match
app.post('/api/match', async (req, res) => {
    try {
        const { categoria } = req.body;

        console.log('🔍 Buscando match para categoria:', categoria);

        if (!categoria) {
            console.log('❌ Categoria não fornecida');
            return res.status(400).json({ 
                success: false, 
                message: 'Categoria é obrigatória.' 
            });
        }

        const profissionais = await Usuario.aggregate([
            { 
                $match: { 
                    'tipo_usuario': 'profissional', 
                    'profissional.especialidades.nome': categoria 
                } 
            },
            { $sample: { size: 1 } },
            { 
                $project: { 
                    _id: '$_id', 
                    nome: '$nome', 
                    profissao: '$profissional.profissao', 
                    especialidades: '$profissional.especialidades' 
                } 
            }
        ]);

        console.log(`✅ Encontrados ${profissionais.length} profissionais para categoria ${categoria}`);

        if (profissionais.length === 0) {
            return res.json({ 
                success: false, 
                message: 'Nenhum profissional encontrado para esta categoria.' 
            });
        }

        const profissional = profissionais[0];
        console.log('✅ Profissional selecionado para match:', profissional.nome);
        res.json({ success: true, profissional });

    } catch (err) {
        console.error('❌ Erro ao buscar profissional para match:', err);
        res.status(500).json({ 
            success: false, 
            message: 'Erro interno ao buscar profissional.',
            error: err.message 
        });
    }
});

// Buscar dados completos de um profissional
app.get('/api/profissionais/match/:id', async (req, res) => {
    try {
        const profissionalId = req.params.id;
        
        console.log('🔍 Buscando dados completos do profissional:', profissionalId);

        // Validar se o ID é válido
        if (!profissionalId || profissionalId === 'undefined' || profissionalId === 'null') {
            console.log('❌ ID inválido:', profissionalId);
            return res.status(400).json({ 
                message: 'ID do profissional inválido.' 
            });
        }

        const profissional = await Usuario.findById(profissionalId)
            .select('nome email cpf profissional tipo_usuario biografia foto data_cadastro');

        if (!profissional) {
            console.log('❌ Profissional não encontrado:', profissionalId);
            return res.status(404).json({ 
                message: 'Profissional não encontrado.' 
            });
        }

        // Verificar se é realmente um profissional
        if (profissional.tipo_usuario !== 'profissional') {
            console.log('❌ Usuário não é profissional:', profissionalId);
            return res.status(400).json({ 
                message: 'Usuário não é um profissional.' 
            });
        }

        console.log('✅ Dados do profissional encontrados:', {
            nome: profissional.nome,
            profissao: profissional.profissional?.profissao,
            area: profissional.profissional?.area_atuacao,
            experiencia: profissional.profissional?.experiencia,
            temCertificados: profissional.profissional?.certificados?.length || 0,
            temEspecialidades: profissional.profissional?.especialidades?.length || 0,
            temFoto: !!profissional.foto
        });

        res.json(profissional);

    } catch (error) {
        console.error('❌ Erro ao buscar profissional:', error);
        res.status(500).json({ 
            message: 'Erro interno ao buscar profissional.',
            error: error.message 
        });
    }
});

// Rota para buscar perfil do usuário
app.get('/api/usuarios/perfil/:id', async (req, res) => {
    try {
        const userId = req.params.id;
        
        console.log('🔍 Buscando perfil do usuário:', userId);
        
        // Validar se o ID é válido
        if (!userId || userId === 'undefined' || userId === 'null') {
            console.log('❌ ID inválido:', userId);
            return res.status(400).json({ 
                error: 'ID do usuário inválido.' 
            });
        }
        
        const usuario = await Usuario.findById(userId)
            .select('nome email biografia foto profissional tipo_usuario data_cadastro');
        
        if (!usuario) {
            console.log('❌ Usuário não encontrado:', userId);
            return res.status(404).json({ error: 'Usuário não encontrado' });
        }
        
        console.log('✅ Perfil encontrado:', {
            nome: usuario.nome,
            tipo: usuario.tipo_usuario,
            temFoto: !!usuario.foto,
            temProfissional: !!usuario.profissional
        });
        
        res.json(usuario);
    } catch (error) {
        console.error('❌ Erro ao buscar perfil:', error);
        res.status(500).json({ 
            error: 'Erro interno do servidor',
            message: error.message 
        });
    }
});

// Rota para atualizar perfil do usuário
app.put('/api/usuarios/perfil/:id', async (req, res) => {
    try {
        const { nome, email, biografia, foto, profissional } = req.body;
        const userId = req.params.id;
        
        console.log('🔍 Atualizando perfil do usuário:', userId);
        console.log('📋 Dados recebidos:', { nome, email, biografia, foto: !!foto, profissional: !!profissional });
        
        // Buscar usuário atual para verificar o tipo
        const usuarioAtual = await Usuario.findById(userId);
        if (!usuarioAtual) {
            console.log('❌ Usuário não encontrado:', userId);
            return res.status(404).json({ error: 'Usuário não encontrado' });
        }
        
        const updateData = {};
        
        // Usuários comuns podem atualizar apenas dados básicos
        if (usuarioAtual.tipo_usuario === 'comum') {
            console.log('👤 Atualizando usuário comum');
            if (nome !== undefined) updateData.nome = nome;
            if (email !== undefined) updateData.email = email;
            if (biografia !== undefined) updateData.biografia = biografia;
            if (foto !== undefined) updateData.foto = foto;
        } 
        // Profissionais podem atualizar todos os dados
        else if (usuarioAtual.tipo_usuario === 'profissional') {
            console.log('👨‍💼 Atualizando profissional');
            if (nome !== undefined) updateData.nome = nome;
            if (email !== undefined) updateData.email = email;
            if (biografia !== undefined) updateData.biografia = biografia;
            if (foto !== undefined) updateData.foto = foto;
            
            if (profissional) {
                // Se não existir dados profissionais, criar estrutura básica
                if (!usuarioAtual.profissional) {
                    updateData.profissional = {
                        profissao: 'Profissional',
                        area_atuacao: 'Área não especificada',
                        experiencia: 'Não informada',
                        local_trabalho: 'Não informado',
                        local_estudo: 'Não informado',
                        certificados: []
                    };
                }
                
                // Mesclar dados existentes com novos
                const profissionalAtual = usuarioAtual.profissional || {};
                updateData.profissional = {
                    ...profissionalAtual,
                    ...profissional
                };
                
                // Tratar certificados especificamente
                if (profissional.certificados && Array.isArray(profissional.certificados)) {
                    if (profissional.certificados.length > 0) {
                        // Se há certificados novos, adicionar aos existentes
                        const certificadosExistentes = profissionalAtual.certificados || [];
                        updateData.profissional.certificados = [
                            ...certificadosExistentes,
                            ...profissional.certificados
                        ];
                    } else {
                        // Manter certificados existentes se não foram enviados novos
                        updateData.profissional.certificados = profissionalAtual.certificados || [];
                    }
                } else {
                    // Manter certificados existentes se não foram enviados
                    updateData.profissional.certificados = profissionalAtual.certificados || [];
                }
                
                // Garantir que campos obrigatórios tenham valores padrão
                if (!updateData.profissional.profissao) {
                    updateData.profissional.profissao = 'Profissional';
                }
                if (!updateData.profissional.area_atuacao) {
                    updateData.profissional.area_atuacao = 'Área não especificada';
                }
                if (!updateData.profissional.experiencia) {
                    updateData.profissional.experiencia = 'Não informada';
                }
                if (!updateData.profissional.local_trabalho) {
                    updateData.profissional.local_trabalho = 'Não informado';
                }
                if (!updateData.profissional.local_estudo) {
                    updateData.profissional.local_estudo = 'Não informado';
                }
            }
        }
        
        console.log('📝 Dados para atualização:', updateData);
        
        const usuario = await Usuario.findByIdAndUpdate(
            userId,
            updateData,
            { new: true, runValidators: true }
        );
        
        console.log('✅ Perfil atualizado com sucesso');
        res.json(usuario);
    } catch (error) {
        console.error('❌ Erro ao atualizar perfil:', error);
        res.status(500).json({ error: 'Erro interno do servidor' });
    }
});

// ----- WebSocket -----
const clients = new Map();
const matchPool = {};

wss.on('connection', (ws, req) => {
    console.log('Nova conexão WebSocket estabelecida');

    ws.on('message', async (message) => {
        try {
            const data = JSON.parse(message);

            if (data.type === 'auth') {
                clients.set(data.userId, ws);
                console.log(`✅ Usuário ${data.userId} conectado via WebSocket`);
            }
            else if (data.type === 'request_match') {
                const { userId, userType, categoria } = data;

                console.log(`🔍 Processando request_match:`, { userId, userType, categoria });

                // Remove usuário de outros pools primeiro
                for (const cat in matchPool) {
                    if (matchPool[cat].clienteId === userId || matchPool[cat].profissionalId === userId) {
                        console.log(`🧹 Removendo usuário ${userId} do pool da categoria ${cat}`);
                        delete matchPool[cat];
                    }
                }

                // Verificar se já existe alguém esperando na categoria
                const poolEntry = matchPool[categoria];
                console.log(`🔍 Pool atual para categoria ${categoria}:`, poolEntry);

                // Lógica de matching corrigida
                let matchFound = false;

                if (poolEntry) {
                    // Se há um cliente esperando e chegou um profissional
                    if (poolEntry.clienteId && userType === 'profissional') {
                        const clienteId = poolEntry.clienteId;
                        const profissionalId = userId;
                        
                        console.log(`🎯 Match encontrado! Cliente ${clienteId} + Profissional ${profissionalId}`);
                        
                        // Buscar dados dos usuários
                        const cliente = await Usuario.findById(clienteId)
                            .select('nome email tipo_usuario biografia foto');
                        const profissional = await Usuario.findById(profissionalId)
                            .select('nome email tipo_usuario profissional biografia foto');

                        if (cliente && profissional) {
                            // Criar room ID único
                            const roomId = `match_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`;

                            // Enviar match para o cliente
                            const clientWS = clients.get(clienteId.toString());
                            if (clientWS && clientWS.readyState === WebSocket.OPEN) {
                                clientWS.send(JSON.stringify({
                                    type: 'match_found',
                                    roomId: roomId,
                                    partner: profissional,
                                    categoria: categoria
                                }));
                                console.log(`✅ Match enviado para cliente ${clienteId}`);
                            }
                            
                            // Enviar match para o profissional
                            const profWS = clients.get(profissionalId.toString());
                            if (profWS && profWS.readyState === WebSocket.OPEN) {
                                profWS.send(JSON.stringify({
                                    type: 'match_found',
                                    roomId: roomId,
                                    partner: cliente,
                                    categoria: categoria
                                }));
                                console.log(`✅ Match enviado para profissional ${profissionalId}`);
                            }

                            // Remover do pool
                            delete matchPool[categoria];
                            matchFound = true;
                            console.log(`🎉 Match realizado com sucesso na categoria ${categoria}! Room: ${roomId}`);
                        }
                    }
                    // Se há um profissional esperando e chegou um cliente
                    else if (poolEntry.profissionalId && userType === 'comum') {
                        const clienteId = userId;
                        const profissionalId = poolEntry.profissionalId;
                        
                        console.log(`🎯 Match encontrado! Cliente ${clienteId} + Profissional ${profissionalId}`);
                        
                        // Buscar dados dos usuários
                        const cliente = await Usuario.findById(clienteId)
                            .select('nome email tipo_usuario biografia foto');
                        const profissional = await Usuario.findById(profissionalId)
                            .select('nome email tipo_usuario profissional biografia foto');

                        if (cliente && profissional) {
                            // Criar room ID único
                            const roomId = `match_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`;

                            // Enviar match para o cliente
                            const clientWS = clients.get(clienteId.toString());
                            if (clientWS && clientWS.readyState === WebSocket.OPEN) {
                                clientWS.send(JSON.stringify({
                                    type: 'match_found',
                                    roomId: roomId,
                                    partner: profissional,
                                    categoria: categoria
                                }));
                                console.log(`✅ Match enviado para cliente ${clienteId}`);
                            }
                            
                            // Enviar match para o profissional
                            const profWS = clients.get(profissionalId.toString());
                            if (profWS && profWS.readyState === WebSocket.OPEN) {
                                profWS.send(JSON.stringify({
                                    type: 'match_found',
                                    roomId: roomId,
                                    partner: cliente,
                                    categoria: categoria
                                }));
                                console.log(`✅ Match enviado para profissional ${profissionalId}`);
                            }

                            // Remover do pool
                            delete matchPool[categoria];
                            matchFound = true;
                            console.log(`🎉 Match realizado com sucesso na categoria ${categoria}! Room: ${roomId}`);
                        }
                    }
                }

                // Se não houve match, adicionar ao pool de espera
                if (!matchFound) {
                    if (!matchPool[categoria]) {
                        matchPool[categoria] = {};
                    }
                    
                    if (userType === 'comum') {
                        matchPool[categoria].clienteId = userId;
                        console.log(`⏳ Cliente ${userId} adicionado ao pool de espera da categoria ${categoria}`);
                    } else if (userType === 'profissional') {
                        matchPool[categoria].profissionalId = userId;
                        console.log(`⏳ Profissional ${userId} adicionado ao pool de espera da categoria ${categoria}`);
                    }
                    
                    console.log(`📊 Pool atual da categoria ${categoria}:`, matchPool[categoria]);
                }
            }
                    else if (data.type === 'chat_message') {
                        // Processar mensagem de chat
                        const { conversationId, message, senderId, receiverId, roomId } = data;
                        
                        console.log(`💬 Processando mensagem: ${senderId} -> ${receiverId} (Room: ${roomId})`);
                        
                        // Salvar mensagem no banco de dados
                        try {
                            const novaMensagem = new Mensagem({
                                conversa_id: conversationId,
                                remetente_id: senderId,
                                conteudo: message
                            });
                            await novaMensagem.save();
                            console.log('✅ Mensagem salva no banco de dados');
                        } catch (error) {
                            console.error('❌ Erro ao salvar mensagem:', error);
                        }
                        
                        // Enviar mensagem para o destinatário
                        const receiverWS = clients.get(receiverId.toString());
                        if (receiverWS && receiverWS.readyState === WebSocket.OPEN) {
                            receiverWS.send(JSON.stringify({
                                type: 'chat_message',
                                conversationId: conversationId,
                                message: message,
                                senderId: senderId,
                                roomId: roomId
                            }));
                            console.log(`✅ Mensagem enviada para ${receiverId}`);
                        } else {
                            console.log(`❌ Destinatário ${receiverId} não está online`);
                        }
                        
                        console.log(`💬 Mensagem processada: ${senderId} -> ${receiverId}`);
                    }
        } catch (error) {
            console.error('❌ Erro ao processar mensagem WebSocket:', error);
        }
    });

    ws.on('close', () => {
        for (const [userId, client] of clients.entries()) {
            if (client === ws) {
                clients.delete(userId);
                console.log(`Usuário ${userId} desconectado`);
                break;
            }
        }
    });
});

// Iniciar servidor
server.listen(PORT, () => {
    console.log(`🚀 Servidor rodando na porta ${PORT}`);
    console.log(`🔗 WebSocket disponível em ws://localhost:${PORT}`);
});
