const { query } = require('../database');
const bcrypt = require('bcrypt');

// REALIZAR LOGIN
exports.entrar = async (req, res) => {
    try {
        const { cpf, senha } = req.body;

        // Verificar se os campos foram preenchidos
        if (!cpf || !senha) {
            return res.status(400).json({
                sucesso: false,
                mensagem: 'Informe o CPF e a senha.'
            });
        }

        // Buscar a pessoa e verificar seus cadastros
        const resultado = await query(
            `SELECT
                p.cpf_pessoa,
                p.nome_pessoa,
                p.senha_pessoa,
                c.pessoa_cpf_pessoa AS cpf_cliente,
                f.pessoa_cpf_pessoa AS cpf_funcionario,
                f.cargo_id_cargo,
                cg.nome_cargo
             FROM pessoa p
             LEFT JOIN cliente c
                ON c.pessoa_cpf_pessoa = p.cpf_pessoa
             LEFT JOIN funcionario f
                ON f.pessoa_cpf_pessoa = p.cpf_pessoa
             LEFT JOIN cargo cg
                ON cg.id_cargo = f.cargo_id_cargo
             WHERE p.cpf_pessoa = $1`,
            [cpf]
        );

        // Verifica se o CPF está cadastrado
        if (resultado.rows.length === 0) {
            return res.status(404).json({
                codigo: 'CPF_NAO_CADASTRADO',
                mensagem: 'CPF não cadastrado.'
            });
        }

        // Verificar se a pessoa existe
        if (resultado.rows.length === 0) {
            return res.status(404).json({
                sucesso: false,
                codigo: 'CPF_NAO_CADASTRADO',
                mensagem: 'CPF não cadastrado.'
            });
        }

        const pessoa = resultado.rows[0];

        // Verificar se a conta ainda não foi ativada
        if (!pessoa.senha_pessoa) {
            return res.status(403).json({
                sucesso: false,
                codigo: 'CONTA_NAO_ATIVADA',
                mensagem: 'Sua conta ainda não foi ativada. Ative sua conta para definir uma senha.'
            });
        }

        // Verificar a senha
        const senhaCorreta = await bcrypt.compare(
            senha,
            pessoa.senha_pessoa
        );

        if (!senhaCorreta) {
            return res.status(401).json({
                sucesso: false,
                mensagem: 'CPF ou senha incorretos.'
            });
        }

        // Identificar os cadastros da pessoa
        const ehCliente = pessoa.cpf_cliente !== null;
        const ehFuncionario = pessoa.cpf_funcionario !== null;
        const ehGerente = ehFuncionario &&
            pessoa.cargo_id_cargo === 1;

        // Definir as opções de acesso
        let opcoesAcesso = [];

        if (ehGerente) {
            opcoesAcesso = ['cliente', 'funcionario'];
        } else {
            if (ehCliente) {
                opcoesAcesso.push('cliente');
            }

            if (ehFuncionario) {
                opcoesAcesso.push('funcionario');
            }
        }

        // Impedir acesso de pessoas sem cadastro válido
        if (opcoesAcesso.length === 0) {
            return res.status(403).json({
                sucesso: false,
                mensagem: 'Esta pessoa não possui um cadastro autorizado.'
            });
        }

        // Criar a sessão com os dados da pessoa
        req.session.usuario = {
            cpf: pessoa.cpf_pessoa,
            nome: pessoa.nome_pessoa,
            ehCliente,
            ehFuncionario,
            ehGerente,
            cargoId: pessoa.cargo_id_cargo,
            cargo: pessoa.nome_cargo,
            opcoesAcesso
        };

        // Salvar a sessão antes de responder
        req.session.save((erro) => {
            if (erro) {
                console.error('Erro ao salvar sessão:', erro);

                return res.status(500).json({
                    sucesso: false,
                    mensagem: 'Não foi possível iniciar a sessão.'
                });
            }

            return res.status(200).json({
                sucesso: true,
                mensagem: 'Login realizado com sucesso!',
                usuario: {
                    nome: pessoa.nome_pessoa,
                    opcoesAcesso
                }
            });
        });

    } catch (error) {
        console.error('Erro ao realizar login:', error);

        return res.status(500).json({
            sucesso: false,
            mensagem: 'Ocorreu um erro ao tentar realizar o login.'
        });
    }
};

// ESCOLHER O TIPO DE ACESSO
exports.selecionarAcesso = async (req, res) => {

    try {
        const { tipo } = req.body;
        const usuario = req.session.usuario;

        // Verificar se existe uma sessão
        if (!usuario) {
            return res.status(401).json({
                sucesso: false,
                mensagem: 'Você precisa realizar o login novamente.'
            });
        }

        // Verificar se a opção escolhida está autorizada
        if (!usuario.opcoesAcesso.includes(tipo)) {
            return res.status(403).json({
                sucesso: false,
                mensagem: 'Você não possui permissão para acessar essa área.'
            });
        }

        // Criar cadastro de cliente para o gerente, se necessário
        if (tipo === 'cliente' && usuario.ehGerente) {

            await query(
                `INSERT INTO cliente
                    (pessoa_cpf_pessoa, data_cadastro_cliente)
                 VALUES ($1, CURRENT_DATE)
                 ON CONFLICT (pessoa_cpf_pessoa) DO NOTHING`,
                [usuario.cpf]
            );

            // Atualizar a informação na sessão
            usuario.ehCliente = true;
        }

        // Registrar a escolha na sessão
        usuario.tipo = tipo;

        // Salvar a sessão antes de responder
        req.session.save((erro) => {

            if (erro) {
                console.error('Erro ao salvar a escolha de acesso:', erro);

                return res.status(500).json({
                    sucesso: false,
                    mensagem: 'Não foi possível selecionar o acesso.'
                });
            }

            return res.status(200).json({
                sucesso: true,
                mensagem: 'Acesso selecionado com sucesso!',
                tipo: usuario.tipo
            });
        });

    } catch (error) {

        console.error('Erro ao selecionar o acesso:', error);

        return res.status(500).json({
            sucesso: false,
            mensagem: 'Não foi possível selecionar o acesso.'
        });
    }
};

// VERIFICAR SE EXISTE UMA SESSÃO ATIVA
exports.verificarSessao = async (req, res) => {

    if (!req.session.usuario) {
        return res.status(401).json({
            sucesso: false,
            autenticado: false,
            mensagem: 'Nenhum usuário está conectado.'
        });
    }

    try {
        const usuario = req.session.usuario;
        let permissoes = [];

        // Se for funcionário e não for o gerente principal, buscar permissões atualizadas no banco
        if (usuario.ehFuncionario && !usuario.ehGerente && usuario.cargoId) {
            const resultadoPermissoes = await query(
                `SELECT p.codigo_permissao
                 FROM cargo_has_permissao cp
                 JOIN permissao p
                    ON p.id_permissao = cp.permissao_id_permissao
                 JOIN cargo c
                    ON c.id_cargo = cp.cargo_id_cargo
                 WHERE cp.cargo_id_cargo = $1
                   AND c.ativo_cargo = true`,
                [Number(usuario.cargoId)]
            );

            permissoes = resultadoPermissoes.rows.map(
                linha => linha.codigo_permissao
            );
        }

        return res.status(200).json({
            sucesso: true,
            autenticado: true,
            usuario: {
                nome: usuario.nome,
                tipo: usuario.tipo,
                ehCliente: usuario.ehCliente,
                ehGerente: usuario.ehGerente,
                permissoes
            }
        });

    } catch (erro) {
        console.error('Erro ao verificar sessão e permissões:', erro);

        return res.status(500).json({
            sucesso: false,
            mensagem: 'Erro ao carregar os dados da sessão.'
        });
    }
};

 // VERIFICAR DADOS PARA ATIVAÇÃO DA CONTA
exports.verificarContaAtivacao = async (req, res) => {

    try {

        const { nome, cpf, email } = req.body;

        // VERIFICAR CAMPOS OBRIGATÓRIOS
        if (!nome || !cpf || !email) {
            return res.status(400).json({
                sucesso: false,
                mensagem: 'Informe seu nome, CPF e e-mail.'
            });
        }

        // VALIDAR CPF
        if (!/^\d{11}$/.test(cpf)) {
            return res.status(400).json({
                sucesso: false,
                mensagem: 'O CPF deve conter exatamente 11 números.'
            });
        }

        // BUSCAR A PESSOA CADASTRADA
        const resultado = await query(
            `SELECT cpf_pessoa, nome_pessoa, email_pessoa, senha_pessoa
             FROM pessoa
             WHERE cpf_pessoa = $1
             AND LOWER(TRIM(nome_pessoa)) = LOWER(TRIM($2))
             AND LOWER(TRIM(email_pessoa)) = LOWER(TRIM($3))`,
            [cpf, nome, email]
        );

        // VERIFICAR SE OS DADOS CONFEREM
        if (resultado.rows.length === 0) {
            return res.status(404).json({
                sucesso: false,
                mensagem: 'Não encontramos um cadastro com esses dados.'
            });
        }

        const pessoa = resultado.rows[0];

        // VERIFICAR SE A CONTA JÁ FOI ATIVADA
        if (pessoa.senha_pessoa !== null) {
            return res.status(409).json({
                sucesso: false,
                mensagem: 'Esta conta já foi ativada.'
            });
        }

        // REGISTRAR ATIVAÇÃO PENDENTE NA SESSÃO
        req.session.ativacaoPendente = {
            cpf: pessoa.cpf_pessoa
        };

        req.session.save((erro) => {

            if (erro) {
                console.error('Erro ao salvar ativação pendente:', erro);

                return res.status(500).json({
                    sucesso: false,
                    mensagem: 'Não foi possível continuar a ativação.'
                });
            }

            return res.status(200).json({
                sucesso: true,
                mensagem: 'Dados verificados! Agora você pode definir sua senha.'
            });
        });

    } catch (erro) {

        console.error('Erro ao verificar conta para ativação:', erro);

        return res.status(500).json({
            sucesso: false,
            mensagem: 'Não foi possível verificar os dados.'
        });
    }
};

 // DEFINIR SENHA NA ATIVAÇÃO DA CONTA
exports.definirSenhaAtivacao = async (req, res) => {

    try {

        const { senha, confirmarSenha } = req.body;

        // VERIFICAR SE OS DADOS FORAM PREENCHIDOS
        if (!senha || !confirmarSenha) {
            return res.status(400).json({
                sucesso: false,
                mensagem: 'Preencha os dois campos de senha.'
            });
        }

        // VALIDAR TAMANHO DA SENHA
        if (senha.length < 8) {
            return res.status(400).json({
                sucesso: false,
                mensagem: 'A senha deve ter pelo menos 8 caracteres.'
            });
        }

        // VERIFICAR SE AS SENHAS SÃO IGUAIS
        if (senha !== confirmarSenha) {
            return res.status(400).json({
                sucesso: false,
                mensagem: 'As senhas não coincidem.'
            });
        }

        // VERIFICAR SE A PESSOA PASSOU PELA ETAPA ANTERIOR
        const ativacaoPendente = req.session.ativacaoPendente;

        if (!ativacaoPendente) {
            return res.status(401).json({
                sucesso: false,
                mensagem: 'Verifique seus dados antes de definir a senha.'
            });
        }

        // PROTEGER A SENHA
        const senhaHash = await bcrypt.hash(senha, 10);

        // SALVAR A SENHA SOMENTE SE A CONTA AINDA NÃO FOI ATIVADA
        const resultado = await query(
            `UPDATE pessoa
             SET senha_pessoa = $1
             WHERE cpf_pessoa = $2
             AND senha_pessoa IS NULL
             RETURNING cpf_pessoa`,
            [senhaHash, ativacaoPendente.cpf]
        );

        // VERIFICAR SE A CONTA FOI ATUALIZADA
        if (resultado.rows.length === 0) {
            return res.status(409).json({
                sucesso: false,
                mensagem: 'Esta conta já foi ativada ou não está disponível.'
            });
        }

        // LIMPAR A ATIVAÇÃO PENDENTE
        req.session.ativacaoPendente = null;

        req.session.save((erro) => {

            if (erro) {
                console.error('Erro ao salvar sessão:', erro);

                return res.status(500).json({
                    sucesso: false,
                    mensagem: 'A senha foi definida, mas não foi possível finalizar a ativação.'
                });
            }

            return res.status(200).json({
                sucesso: true,
                mensagem: 'Conta ativada com sucesso! Você já pode entrar com seu CPF e senha.'
            });
        });

    } catch (erro) {

        console.error('Erro ao definir senha na ativação:', erro);

        return res.status(500).json({
            sucesso: false,
            mensagem: 'Não foi possível definir a senha.'
        });
    }
};

// ENCERRAR A SESSÃO
exports.sair = (req, res) => {

    req.session.destroy((erro) => {

        if (erro) {
            console.error('Erro ao encerrar sessão:', erro);

            return res.status(500).json({
                sucesso: false,
                mensagem: 'Não foi possível encerrar a sessão.'
            });
        }

        res.clearCookie('connect.sid', {
            path: '/',
            httpOnly: true,
            secure: false,
            sameSite: 'lax'
        });

        return res.status(200).json({
            sucesso: true,
            mensagem: 'Você saiu da sua conta.'
        });
    });
};