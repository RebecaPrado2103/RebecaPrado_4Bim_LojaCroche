const formIdentificacao = document.getElementById('form-identificacao');
const formCriarSenha = document.getElementById('form-criar-senha');
const mensagem = document.getElementById('mensagem-ativacao');

// ENDEREÇO DO BACKEND
const API_LOGIN = 'http://127.0.0.1:3001/api/login';


// MOSTRAR MENSAGEM NA PÁGINA
function mostrarMensagem(texto, sucesso = false) {

    mensagem.textContent = texto;
    mensagem.style.display = 'block';

    mensagem.style.color = sucesso
        ? '#536b4b'
        : '#b45c68';
}


// ETAPA 1: VERIFICAR OS DADOS
formIdentificacao.addEventListener('submit', async (evento) => {

    evento.preventDefault();

    const nome = document.getElementById('nome-completo').value.trim();

    // REMOVER PONTUAÇÃO DO CPF
    const cpf = document.getElementById('cpf-ativacao')
        .value.replace(/\D/g, '');

    const email = document.getElementById('email-ativacao')
        .value.trim();

    try {

        const resposta = await fetch(
            `${API_LOGIN}/ativacao/verificar`,
            {
                method: 'POST',
                headers: {
                    'Content-Type': 'application/json'
                },
                credentials: 'include',
                body: JSON.stringify({
                    nome,
                    cpf,
                    email
                })
            }
        );

        const dados = await resposta.json();

        if (!resposta.ok) {
            mostrarMensagem(
                dados.mensagem || 'Não foi possível verificar seus dados.'
            );
            return;
        }

        // ESCONDER A IDENTIFICAÇÃO
        formIdentificacao.hidden = true;

        // MOSTRAR A CRIAÇÃO DA SENHA
        formCriarSenha.hidden = false;

        mostrarMensagem(
            'Dados verificados! Agora você pode criar sua senha.',
            true
        );

    } catch (erro) {

        console.error('Erro ao verificar dados:', erro);

        mostrarMensagem(
            'Não foi possível conectar ao servidor.'
        );
    }
});


// ETAPA 2: CRIAR A SENHA
formCriarSenha.addEventListener('submit', async (evento) => {

    evento.preventDefault();

    const senha = document.getElementById('senha-nova').value;

    const confirmarSenha = document.getElementById('confirmar-senha').value;

    // VERIFICAR SE AS SENHAS COINCIDEM
    if (senha !== confirmarSenha) {
        mostrarMensagem('As senhas não coincidem.');
        return;
    }

    try {

        const resposta = await fetch(
            `${API_LOGIN}/ativacao/senha`,
            {
                method: 'POST',
                headers: {
                    'Content-Type': 'application/json'
                },
                credentials: 'include',
                body: JSON.stringify({
                    senha,
                    confirmarSenha
                })
            }
        );

        const dados = await resposta.json();

        if (!resposta.ok) {
            mostrarMensagem(
                dados.mensagem || 'Não foi possível definir a senha.'
            );
            return;
        }

        mostrarMensagem(
            'Conta ativada com sucesso! Redirecionando para o login...',
            true
        );

        // REDIRECIONAR PARA O LOGIN
        setTimeout(() => {
            window.location.href = '../login/index.html';
        }, 2000);

    } catch (erro) {

        console.error('Erro ao definir senha:', erro);

        mostrarMensagem(
            'Não foi possível conectar ao servidor.'
        );
    }
});