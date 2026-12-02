const URL_API = 'http://127.0.0.1:3001';

// Elementos da página
const listaTodasMovimentacoes = document.getElementById('lista-todas-movimentacoes');
const totalMovimentacoes = document.getElementById('total-movimentacoes');
const pesquisaMovimentacao = document.getElementById('pesquisa-movimentacao');
const filtroTipo = document.getElementById('filtro-tipo');

// Lista completa recebida do servidor
let todasMovimentacoes = [];

// Inicialização
document.addEventListener('DOMContentLoaded', () => {
    carregarTodasMovimentacoes();
});

// Buscar histórico completo no servidor
async function carregarTodasMovimentacoes() {
    try {
        const resposta = await fetch(`${URL_API}/api/estoque/movimentacoes`, {
            credentials: 'include'
        });

        const dados = await resposta.json();

        if (!resposta.ok || !dados.sucesso) {
            throw new Error(dados.mensagem || 'Não foi possível carregar o histórico.');
        }

        todasMovimentacoes = dados.movimentacoes;
        filtrarMovimentacoes();

    } catch (erro) {
        console.error('Erro ao carregar movimentações:', erro);
        mostrarMensagemTabela('Não foi possível carregar o histórico de movimentações.');
    }
}

// Aplicar pesquisa e filtro por tipo
function filtrarMovimentacoes() {
    const termo = pesquisaMovimentacao.value.toLowerCase().trim();
    const tipoSelecionado = filtroTipo.value.toLowerCase();

    const filtradas = todasMovimentacoes.filter(mov => {
        const produto = (mov.nome_produto || '').toLowerCase();
        const responsavel = (mov.nome_funcionario || 'não informado').toLowerCase();
        const observacao = (mov.observacao_movimentacao || 'sem observação').toLowerCase();
        const tipo = (mov.tipo_movimentacao || '').toLowerCase();

        const correspondeTexto =
            produto.includes(termo) ||
            responsavel.includes(termo) ||
            observacao.includes(termo);

        const correspondeTipo =
            tipoSelecionado === 'todos' || tipo === tipoSelecionado;

        return correspondeTexto && correspondeTipo;
    });

    totalMovimentacoes.textContent = `Exibindo: ${filtradas.length} de ${todasMovimentacoes.length}`;
    exibirMovimentacoes(filtradas);
}

// Exibir movimentações na tabela
function exibirMovimentacoes(lista) {
    listaTodasMovimentacoes.innerHTML = '';

    if (lista.length === 0) {
        mostrarMensagemTabela('Nenhuma movimentação encontrada para os filtros informados.');
        return;
    }

    lista.forEach(movimentacao => {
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

        listaTodasMovimentacoes.appendChild(linha);
    });
}

function mostrarMensagemTabela(texto) {
    listaTodasMovimentacoes.innerHTML = '';

    const linha = document.createElement('tr');
    const celula = document.createElement('td');

    celula.colSpan = 6;
    celula.className = 'mensagem-tabela';
    celula.textContent = texto;

    linha.appendChild(celula);
    listaTodasMovimentacoes.appendChild(linha);
}

// Eventos dos filtros
pesquisaMovimentacao.addEventListener('input', filtrarMovimentacoes);
filtroTipo.addEventListener('change', filtrarMovimentacoes);