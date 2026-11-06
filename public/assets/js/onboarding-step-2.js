document.addEventListener('DOMContentLoaded', () => {
    const cardDestaque = document.getElementById('card-destaque');
    const itensDestaque = document.querySelectorAll('.item-destaque');
    const botaoContinuar = document.getElementById('botao-continuar');

    cardDestaque.classList.add('fade-in');

    itensDestaque.forEach(item => {
        item.addEventListener('click', () => {
            const ativo = item.classList.contains('ativo');
            itensDestaque.forEach(i => i.classList.remove('ativo'));
            if (!ativo) item.classList.add('ativo');
        });
    });

    if (botaoContinuar) {
        botaoContinuar.addEventListener('click', () => {
            cardDestaque.style.animation = 'fadeOut 0.6s ease-in forwards';
            setTimeout(() => window.location.href = 'onboarding-step-3.html', 600);
        });
    }
});
