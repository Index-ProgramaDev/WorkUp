document.addEventListener('DOMContentLoaded', () => {
    const professionalCard = document.getElementById('professionalCard');
    const commonCard = document.getElementById('commonCard');
    const continueProfessionalButton = document.getElementById('continueProfessional');
    const continueCommonButton = document.getElementById('continueCommon');

    const handleProfessionalClick = () => {
        window.location.href = 'index.html';
    };

    const handleCommonClick = () => {
        const modal = document.createElement('div');
        modal.className = 'fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center p-4 z-50';
        modal.innerHTML = `
            <div class="bg-white rounded-lg shadow-xl p-6 text-center max-w-sm">
                <h3 class="text-xl font-bold text-gray-800 mb-4">Funcionalidade em Desenvolvimento!</h3>
                <p class="text-gray-600 mb-6">A conta Comum ainda está sendo construída. Volte em breve para explorar!</p>
                <button id="closeModal" class="bg-blue-600 text-white font-semibold py-2 px-6 rounded-lg hover:bg-blue-700 transition-colors">Entendi</button>
            </div>
        `;
        document.body.appendChild(modal);
        document.getElementById('closeModal').addEventListener('click', () => {
            document.body.removeChild(modal);
        });
    };

    if (continueProfessionalButton) continueProfessionalButton.addEventListener('click', handleProfessionalClick);
    if (continueCommonButton) continueCommonButton.addEventListener('click', handleCommonClick);

    if (professionalCard) {
        professionalCard.addEventListener('click', (event) => {
            if (event.target !== continueProfessionalButton) handleProfessionalClick();
        });
    }

    if (commonCard) {
        commonCard.addEventListener('click', (event) => {
            if (event.target !== continueCommonButton) handleCommonClick();
        });
    }
});
