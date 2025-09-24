document.addEventListener('DOMContentLoaded', () => {
    const sidebar = document.querySelector('.sidebar');
    const openSidebarBtn = document.querySelector('.sidebar-open');
    const closeSidebarBtn = document.querySelector('.sidebar-close');
    const overlay = document.querySelector('.overlay');
    const body = document.body;

    // Abrir sidebar
    function openSidebar() {
        sidebar.style.left = '0';
        overlay.style.display = 'block';
    }

    // Fechar sidebar
    function closeSidebar() {
        sidebar.style.left = '-260px';
        overlay.style.display = 'none';
    }

    if (openSidebarBtn) openSidebarBtn.addEventListener('click', openSidebar);
    if (closeSidebarBtn) closeSidebarBtn.addEventListener('click', closeSidebar);
    if (overlay) overlay.addEventListener('click', closeSidebar);

    // Ajustar ao redimensionar a janela
    window.addEventListener('resize', () => {
        if (window.innerWidth >= 768) {
            sidebar.style.left = '0';
            overlay.style.display = 'none';
        } else {
            sidebar.style.left = '-260px';
        }
    });

    // --- Tema Claro/Escuro ---
    const themeToggle = document.getElementById('theme-toggle');
    const currentTheme = localStorage.getItem('theme');
    if (currentTheme === 'dark') {
        body.classList.add('dark-theme');
        themeToggle.checked = true;
    }

    themeToggle.addEventListener('change', () => {
        if (themeToggle.checked) {
            body.classList.add('dark-theme');
            localStorage.setItem('theme', 'dark');
        } else {
            body.classList.remove('dark-theme');
            localStorage.setItem('theme', 'light');
        }
    });

    // --- Tamanho da Fonte ---
    const fontDecrease = document.getElementById('font-decrease');
    const fontIncrease = document.getElementById('font-increase');
    const fontDisplay = document.getElementById('font-size-display');
    const root = document.documentElement;

    const sizes = ['small', 'medium', 'large'];
    let currentIndex = 1;

    const savedSize = localStorage.getItem('fontSize');
    if (savedSize) {
        currentIndex = sizes.indexOf(savedSize);
        if (currentIndex === -1) currentIndex = 1;
    }

    function updateFont() {
        let sizePx = 16;
        switch(sizes[currentIndex]) {
            case 'small': sizePx = 14; fontDisplay.textContent = 'Pequeno'; break;
            case 'medium': sizePx = 16; fontDisplay.textContent = 'Médio'; break;
            case 'large': sizePx = 18; fontDisplay.textContent = 'Grande'; break;
        }
        root.style.setProperty('--base-font-size', sizePx + 'px');
        localStorage.setItem('fontSize', sizes[currentIndex]);
    }

    fontDecrease.addEventListener('click', () => {
        if (currentIndex > 0) {
            currentIndex--;
            updateFont();
        }
    });
    fontIncrease.addEventListener('click', () => {
        if (currentIndex < sizes.length - 1) {
            currentIndex++;
            updateFont();
        }
    });

    updateFont();

    // --- Idioma ---
    const languageSelect = document.getElementById('language-select');
    const savedLang = localStorage.getItem('language');
    if (savedLang) languageSelect.value = savedLang;

    languageSelect.addEventListener('change', () => {
        const selected = languageSelect.value;
        localStorage.setItem('language', selected);
        console.log(`Idioma alterado para: ${selected}`);
    });

    // --- Excluir Conta ---
    const deleteBtn = document.getElementById('delete-account-btn');
    const modal = document.getElementById('delete-confirmation-modal');
    const confirmBtn = document.getElementById('confirm-delete-btn');
    const cancelBtn = document.getElementById('cancel-delete-btn');

    deleteBtn.addEventListener('click', () => modal.classList.remove('hidden'));
    cancelBtn.addEventListener('click', () => modal.classList.add('hidden'));
    confirmBtn.addEventListener('click', () => {
        console.log('Conta excluída!');
        modal.classList.add('hidden');
    });
});
