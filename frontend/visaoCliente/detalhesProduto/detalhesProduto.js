// EXIBE NOTIFICAÇÕES NA TELA
function mostrarNotificacao(mensagem) {

    const notificacao = document.getElementById('notificacao');

    notificacao.textContent = mensagem;
    notificacao.classList.add('mostrar');

    setTimeout(() => {
        notificacao.classList.remove('mostrar');
    }, 3000);

}

// Identifica o ID do produto presente na URL
const parametros = new URLSearchParams(window.location.search);
const idProduto = parametros.get('id');

// Busca os detalhes do produto no banco de dados
async function carregarDetalhesProduto() {

    const conteudo = document.getElementById('conteudo-produto');

    try {

        const resposta = await fetch(
            `http://localhost:3001/api/produtos/${idProduto}`
        );

        const dados = await resposta.json();

        if (!resposta.ok || !dados.sucesso) {
            throw new Error(dados.mensagem || 'Produto não encontrado.');
        }

        const produto = dados.produto;

        // Cria a área de informações do produto
        conteudo.innerHTML = `
            <div class="produto-detalhe-card">

                <div class="produto-detalhe-imagem">
                    <img
                        id="imagem-detalhe"
                        src="http://127.0.0.1:3001/imagens/produto/${produto.id_produto}.png"
                        alt="${produto.nome_produto}"
                    >
                </div>

                <div class="produto-detalhe-informacoes">

                    <p class="produto-detalhe-categoria">
                        ${produto.categoria_produto}
                    </p>

                    <h1>${produto.nome_produto}</h1>

                    <p class="produto-detalhe-preco">
                        ${Number(produto.preco_unitario_produto).toLocaleString(
            'pt-BR',
            { style: 'currency', currency: 'BRL' }
        )}
                    </p>

                    <p class="produto-detalhe-estoque">
                        ${produto.quantidade_estoque_produto} unidades disponíveis
                    </p>

                    <div class="produto-detalhe-quantidade">
                        <label for="quantidade">Quantidade:</label>

                        <input
                            type="number"
                            id="quantidade"
                            min="1"
                            max="${produto.quantidade_estoque_produto}"
                            value="1"
                        >
                    </div>

                    <div class="botoes-compra">

                        <button class="botao-adicionar-carrinho">
                            Adicionar ao carrinho
                        </button>

                        <button class="botao-comprar-agora">
                            Comprar agora
                        </button>

                    </div>

                </div>

            </div>
        `;

        // CONFIGURA A IMAGEM PADRÃO
        const imagemDetalhe = document.getElementById('imagem-detalhe');

        imagemDetalhe.onerror = function () {
            this.onerror = null;
            this.src = 'http://127.0.0.1:3001/imagens/silhueta.png';
        };

        // BOTÃO ADICIONAR AO CARRINHO
        const botaoAdicionar = document.querySelector(
            '.botao-adicionar-carrinho'
        );

        botaoAdicionar.addEventListener('click', async function () {

            const campoQuantidade = document.getElementById('quantidade');
            const quantidade = Number(campoQuantidade.value);

            // Verifica a quantidade informada
            if (
                !Number.isInteger(quantidade) ||
                quantidade < 1 ||
                quantidade > produto.quantidade_estoque_produto
            ) {
                alert('Informe uma quantidade válida.');
                return;
            }

            try {

                // Envia o produto para o carrinho no banco de dados
                const resposta = await fetch(
                    'http://127.0.0.1:3001/api/carrinho/itens',
                    {
                        method: 'POST',
                        headers: {
                            'Content-Type': 'application/json'
                        },
                        credentials: 'include',
                        body: JSON.stringify({
                            idProduto: produto.id_produto,
                            quantidade: quantidade
                        })
                    }
                );

                const resultado = await resposta.json();

                // Verifica se o cliente está conectado
                if (resposta.status === 401) {
                    alert('Entre na sua conta para adicionar produtos ao carrinho!');
                    window.location.href = '../../login/index.html';
                    return;
                }

                if (!resposta.ok || !resultado.sucesso) {
                    throw new Error(resultado.mensagem);
                }

                mostrarNotificacao('Produto adicionado ao carrinho!');

            } catch (error) {

                console.error('Erro ao adicionar produto:', error);
                alert(error.message || 'Não foi possível adicionar o produto.');

            }

        });

        // BOTÃO COMPRAR AGORA
        const botaoComprar = document.querySelector(
            '.botao-comprar-agora'
        );

        botaoComprar.addEventListener('click', async function () {

            const campoQuantidade = document.getElementById('quantidade');
            const quantidade = Number(campoQuantidade.value);

            // VERIFICA A QUANTIDADE INFORMADA
            if (
                !Number.isInteger(quantidade) ||
                quantidade < 1 ||
                quantidade > produto.quantidade_estoque_produto
            ) {
                alert('Informe uma quantidade válida.');
                return;
            }

            try {

                // VERIFICA SE O CLIENTE ESTÁ CONECTADO
                const respostaSessao = await fetch(
                    'http://127.0.0.1:3001/api/login/sessao',
                    {
                        credentials: 'include'
                    }
                );

                const resultadoSessao = await respostaSessao.json();

                if (!respostaSessao.ok || !resultadoSessao.autenticado) {
                    alert('Entre na sua conta para realizar a compra!');
                    window.location.href = '../../login/index.html';
                    return;
                }

                // LIMPA POSSÍVEIS DADOS DE UMA COMPRA ANTERIOR
                sessionStorage.removeItem('itensCompra');

                // GUARDA OS DADOS DA COMPRA DIRETA
                sessionStorage.setItem(
                    'compraDireta',
                    JSON.stringify({
                        idProduto: produto.id_produto,
                        quantidade: quantidade
                    })
                );

                // ENCAMINHA PARA A FINALIZAÇÃO
                window.location.href = '../finalizar/index.html';

            } catch (error) {

                console.error('Erro ao iniciar compra:', error);

                alert('Não foi possível iniciar sua compra. Tente novamente.');

            }

        });

    } catch (error) {

        console.error('Erro:', error);

        conteudo.innerHTML = `
            <p class="mensagem-erro">
                ${error.message}
            </p>
        `;
    }
}

// Executa a função
carregarDetalhesProduto();