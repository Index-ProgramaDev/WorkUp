document.addEventListener('DOMContentLoaded', () => {
    const introCard = document.getElementById('cartao-introducao');
    const continueButton = document.getElementById('botao-continuar');

    introCard.classList.add('fade-in');

    if (continueButton) {
        continueButton.addEventListener('click', () => {
            introCard.style.animation = 'fadeOut 0.6s ease-in forwards';
            setTimeout(() => window.location.href = 'onboarding-step-2.html', 600);
        });
    }
});

