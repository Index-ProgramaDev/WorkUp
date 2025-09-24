document.addEventListener('DOMContentLoaded', function() {
    const cardFinal = document.getElementById('card-final');
    const botaoFinalizar = document.getElementById('botao-finalizar');

    cardFinal.classList.add('fade-in');

    if (botaoFinalizar) {
        botaoFinalizar.addEventListener('click', function() {
            cardFinal.style.animation = 'fadeOut 0.6s ease-in forwards'; 
            
            setTimeout(() => {
            window.location.href = 'login.html'; 
            }, 600); 
        });
    }
});