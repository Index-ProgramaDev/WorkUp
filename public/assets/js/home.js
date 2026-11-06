document.addEventListener('DOMContentLoaded', function () {
    const barraLateralDesktop = document.getElementById('barraLateralDesktop');
    const alternarSidebarBtn = document.getElementById('alternarSidebarBtn');
    const iconeAlternarSidebar = alternarSidebarBtn ? alternarSidebarBtn.querySelector('i') : null;

    const itensNavegacaoSidebar = document.querySelectorAll('.item-navegacao-sidebar');

    if (alternarSidebarBtn && barraLateralDesktop && iconeAlternarSidebar) {
        alternarSidebarBtn.addEventListener('click', function () {
            const sidebarEstaEscondida = barraLateralDesktop.classList.contains('colapsada');

            barraLateralDesktop.classList.toggle('colapsada');
            document.body.classList.toggle('sidebar-colapsada');

            if (sidebarEstaEscondida) {
                iconeAlternarSidebar.classList.remove('fa-chevron-right');
                iconeAlternarSidebar.classList.add('fa-chevron-left');
            } else {
                iconeAlternarSidebar.classList.remove('fa-chevron-left');
                iconeAlternarSidebar.classList.add('fa-chevron-right');
            }
        });
    }

    itensNavegacaoSidebar.forEach(item => {
        item.addEventListener('click', function (evento) {
            evento.preventDefault();

            itensNavegacaoSidebar.forEach(outroItem => {
                outroItem.classList.remove('ativo');
            });

            this.classList.add('ativo');
        });
    });
});
