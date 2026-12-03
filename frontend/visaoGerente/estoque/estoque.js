const URL_API = 'http://127.0.0.1:3001';

// Elementos da página
const totalProdutos = document.getElementById('total-produtos');
const produtosEstoqueBaixo = document.getElementById('produtos-estoque-baixo');
const produtosSemEstoque = document.getElementById('produtos-sem-estoque');

const listaProdutos = document.getElementById('lista-produtos');
const pesquisaProduto = document.getElementById('pesquisa-produto');
const filtroEstoque = document.getElementById('filtro-estoque');
const listaMovimentacoes = document.getElementById('lista-movimentacoes');

// Campos de busca e seleção de produtos nos formulários
const seletoresMovimentacao = {
    entrada: {
        campoBusca: document.getElementById('busca-produto-entrada'),
        campoId: document.getElementById('produto-entrada'),
        listaOpcoes: document.getElementById('opcoes-produto-entrada')
    },
    saida: {
        campoBusca: document.getElementById('busca-produto-saida'),
        campoId: document.getElementById('produto-saida'),
        listaOpcoes: document.getElementById('opcoes-produto-saida')
    }
};

// Produtos recebidos do servidor
let produtos = [];

// Inicialização
document.addEventListener('DOMContentLoaded', () => {
    configurarSeletorProduto('entrada');
    configurarSeletorProduto('saida');
    listarProdutos();
    listarMovimentacoes();
});

// Configurar comportamento do campo de busca de produto
function configurarSeletorProduto(tipo) {
    const { campoBusca, campoId, listaOpcoes } = seletoresMovimentacao[tipo];

    // Abrir e filtrar ao focar ou digitar
    campoBusca.addEventListener('focus', () => {
        renderizarOpcoesProduto(tipo, campoBusca.value);
    });

    campoBusca.addEventListener('input', () => {
        // Se o usuário editar o texto manualmente, limpa o ID selecionado até escolher na lista
        campoId.value = '';
        renderizarOpcoesProduto(tipo, campoBusca.value);
    });

    // Fechar ao clicar fora do seletor
    document.addEventListener('click', (event) => {
        if (!campoBusca.parentElement.contains(event.target)) {
            listaOpcoes.hidden = true;
        }
    });
}

// Renderizar a lista filtrada de produtos
function renderizarOpcoesProduto(tipo, termoBusca = '') {
    const { campoBusca, campoId, listaOpcoes } = seletoresMovimentacao[tipo];
    const termo = termoBusca.toLowerCase().trim();

    const filtrados = produtos.filter(produto => {
        const nome = produto.nome_produto.toLowerCase();
        const codigo = String(produto.id_produto);
        return nome.includes(termo) || codigo.includes(termo);
    });

    listaOpcoes.innerHTML = '';

    if (filtrados.length === 0) {
        const itemVazio = document.createElement('li');
        itemVazio.className = 'opcao-produto-vazia';
        itemVazio.textContent = 'Nenhum produto encontrado.';
        listaOpcoes.appendChild(itemVazio);
        listaOpcoes.hidden = false;
        return;
    }

    filtrados.forEach(produto => {
        const item = document.createElement('li');
        item.className = 'opcao-produto-item';

        const infoEsquerda = document.createElement('div');

        const spanNome = document.createElement('span');
        spanNome.className = 'opcao-produto-nome';
        spanNome.textContent = produto.nome_produto;

        const spanCodigo = document.createElement('span');
        spanCodigo.className = 'opcao-produto-codigo';
        spanCodigo.textContent = `#${produto.id_produto}`;

        infoEsquerda.append(spanNome, spanCodigo);

        const spanEstoque = document.createElement('span');
        spanEstoque.className = 'opcao-produto-estoque';
        spanEstoque.textContent = `Estoque: ${produto.quantidade_estoque_produto}`;

        item.append(infoEsquerda, spanEstoque);

        // mousedown evita conflito com perda de foco antes do clique
        item.addEventListener('mousedown', (event) => {
            event.preventDefault();
            campoId.value = produto.id_produto;
            campoBusca.value = `${produto.nome_produto} (#${produto.id_produto})`;
            listaOpcoes.hidden = true;
        });

        listaOpcoes.appendChild(item);
    });

    listaOpcoes.hidden = false;
}

// Buscar produtos no servidor
async function listarProdutos() {
    try {
        const resposta = await fetch(`${URL_API}/api/produtos/gerenciar/listar`, {
            credentials: 'include'
        });

        const dados = await resposta.json();

        if (!resposta.ok || !dados.sucesso) {
            throw new Error(dados.mensagem || 'Não foi possível carregar os produtos.');
        }

        produtos = dados.produtos;

        atualizarResumo();
        exibirProdutos(produtos);

    } catch (erro) {
        console.error('Erro ao carregar estoque:', erro);
        listaProdutos.textContent = 'Não foi possível carregar os produtos.';
    }
}

// Buscar histórico de movimentações no servidor
async function listarMovimentacoes() {
    try {
        const resposta = await fetch(`${URL_API}/api/estoque/movimentacoes`, {
            credentials: 'include'
        });

        const dados = await resposta.json();

        if (!resposta.ok || !dados.sucesso) {
            throw new Error(dados.mensagem || 'Não foi possível carregar o histórico.');
        }

        const ultimasMovimentacoes = dados.movimentacoes.slice(0, 10);
        exibirMovimentacoes(ultimasMovimentacoes);

    } catch (erro) {
        console.error('Erro ao carregar movimentações:', erro);
        listaMovimentacoes.innerHTML = '';

        const linha = document.createElement('tr');
        const celula = document.createElement('td');

        celula.colSpan = 6;
        celula.textContent = 'Não foi possível carregar o histórico.';

        linha.appendChild(celula);
        listaMovimentacoes.appendChild(linha);
    }
}

// Exibir movimentações na tabela
function exibirMovimentacoes(movimentacoes) {
    listaMovimentacoes.innerHTML = '';

    if (movimentacoes.length === 0) {
        const linha = document.createElement('tr');
        const celula = document.createElement('td');

        celula.colSpan = 6;
        celula.textContent = 'Nenhuma movimentação registrada.';

        linha.appendChild(celula);
        listaMovimentacoes.appendChild(linha);

        return;
    }

    movimentacoes.forEach(movimentacao => {
        const linha = document.createElement('tr');
        const dataFormatada = new Date(movimentacao.data_movimentacao).toLocaleString('pt-BR');

        const informacoes = [
            movimentacao.nome_produto,
            movimentacao.tipo_movimentacao,
            movimentacao.quantidade_movimentacao,
            dataFormatada,
            movimentacao.nome_funcionario || 'Não informado',
            movimentacao.observacao_movimentacao || 'Sem observação'
        ];

        informacoes.forEach(informacao => {
            const celula = document.createElement('td');
            celula.textContent = informacao;
            linha.appendChild(celula);
        });

        listaMovimentacoes.appendChild(linha);
    });
}

// Atualizar os indicadores
function atualizarResumo() {
    totalProdutos.textContent = produtos.length;

    produtosEstoqueBaixo.textContent = produtos.filter(
        produto => Number(produto.quantidade_estoque_produto) > 0 &&
            Number(produto.quantidade_estoque_produto) <= 5
    ).length;

    produtosSemEstoque.textContent = produtos.filter(
        produto => Number(produto.quantidade_estoque_produto) === 0
    ).length;
}

// Exibir produtos
function exibirProdutos(lista) {
    listaProdutos.innerHTML = '';

    if (lista.length === 0) {
        listaProdutos.textContent = 'Nenhum produto encontrado.';
        return;
    }

    lista.forEach(produto => {
        const item = document.createElement('div');
        item.classList.add('produto-estoque');

        item.innerHTML = `
            <div>
                <h3>${produto.nome_produto}</h3>
                <p>Código: ${produto.id_produto}</p>
            </div>

            <div>
                <p>Quantidade em estoque</p>
                <strong>${produto.quantidade_estoque_produto}</strong>
            </div>
        `;

        listaProdutos.appendChild(item);
    });
}

// Aplicar pesquisa e filtros
function filtrarProdutos() {
    const pesquisa = pesquisaProduto.value.toLowerCase().trim();
    const filtro = filtroEstoque.value;

    let produtosFiltrados = produtos.filter(produto => {
        const nome = produto.nome_produto.toLowerCase();
        const codigo = String(produto.id_produto);

        const correspondePesquisa =
            nome.includes(pesquisa) || codigo.includes(pesquisa);

        const quantidade = Number(produto.quantidade_estoque_produto);

        let correspondeFiltro = true;

        if (filtro === 'baixo') {
            correspondeFiltro = quantidade > 0 && quantidade <= 5;
        }

        if (filtro === 'zerado') {
            correspondeFiltro = quantidade === 0;
        }

        return correspondePesquisa && correspondeFiltro;
    });

    exibirProdutos(produtosFiltrados);
}

// Eventos dos campos
pesquisaProduto.addEventListener('input', filtrarProdutos);
filtroEstoque.addEventListener('change', filtrarProdutos);

// Registrar entrada ou saída de produtos
async function registrarMovimentacao(event, tipo) {
    event.preventDefault();

    const ehEntrada = tipo === 'entrada';
    const seletor = seletoresMovimentacao[tipo];

    const campoQuantidade = document.getElementById(
        ehEntrada ? 'quantidade-entrada' : 'quantidade-saida'
    );
    const campoObservacao = document.getElementById(
        ehEntrada ? 'observacao-entrada' : 'observacao-saida'
    );

    const dados = {
        produto_id: Number(seletor.campoId.value),
        quantidade: Number(campoQuantidade.value),
        observacao: campoObservacao.value.trim()
    };

    if (!dados.produto_id) {
        alert('Selecione um produto válido da lista.');
        seletor.campoBusca.focus();
        return;
    }

    if (!Number.isInteger(dados.quantidade) || dados.quantidade <= 0) {
        alert('Informe uma quantidade válida.');
        return;
    }

    try {
        const resposta = await fetch(`${URL_API}/api/estoque/${tipo}`, {
            method: 'POST',
            headers: {
                'Content-Type': 'application/json'
            },
            credentials: 'include',
            body: JSON.stringify(dados)
        });

        const resultado = await resposta.json();

        if (!resposta.ok || !resultado.sucesso) {
            throw new Error(resultado.mensagem || 'Não foi possível registrar a movimentação.');
        }

        alert(resultado.mensagem);

        // Limpar o formulário e o ID oculto
        event.target.reset();
        seletor.campoId.value = '';
        seletor.listaOpcoes.hidden = true;

        // Atualizar produtos e quantidades na página
        await listarProdutos();
        await listarMovimentacoes();

    } catch (erro) {
        console.error(`Erro ao registrar ${tipo}:`, erro);
        alert(erro.message);
    }
}

// Eventos dos formulários
document.getElementById('form-entrada').addEventListener('submit', (event) => {
    registrarMovimentacao(event, 'entrada');
});

document.getElementById('form-saida').addEventListener('submit', (event) => {
    registrarMovimentacao(event, 'saida');
});