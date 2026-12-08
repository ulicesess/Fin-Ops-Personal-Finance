(function (F) {
    'use strict';
    const { STORAGE_KEYS, state, salvarBancoLocal, estaEmModoNuvem, triggerRefresh, carregarDadosServidor, enviarPostServidor, pararGravacaoSeAtiva, parsearValorBR, normalizarTextoSimples, detectarTipoSemantico, classificarCategoriaOficial, ehAssinaturaRecorrenteEstrita, mostrarToast } = F;

// ============================================================================
// A.R.G.O.S. FIN-OPS — CAPTURA IA MULTIMODAL & CHATBOT FIN IA
// ============================================================================


// ============================================================================
// CHATBOT FIN IA
// ============================================================================
function adicionarBalaoChat(texto, remetente = 'ia') {
    const c = document.getElementById('chatMessagesContainer');
    if (!c) return;
    const w = document.createElement('div');
    w.className = remetente === 'user' ? 'flex justify-end' : 'flex justify-start';
    const b = document.createElement('div');
    b.className = remetente === 'user'
        ? 'max-w-[82%] rounded-2xl rounded-tr-sm px-4 py-3 bg-[#D96234] text-white text-xs leading-relaxed shadow-sm'
        : 'max-w-[82%] rounded-2xl rounded-tl-sm px-4 py-3 bg-[#706194] text-white text-xs leading-relaxed whitespace-pre-wrap shadow-sm';
    b.innerText = texto;
    w.appendChild(b);
    c.appendChild(w);
    c.scrollTop = c.scrollHeight;
}

function gerarDiagnosticoRapidoChat() {
    const inp = document.getElementById('inputPerguntaIA');
    if (inp) inp.value = 'Faça um diagnóstico completo do meu Burn Rate e das minhas finanças neste mês.';
    enviarMensagemChatIA();
}

async function enviarMensagemChatIA() {
    const inp = document.getElementById('inputPerguntaIA');
    if (!inp) return;
    const txt = inp.value.trim();
    if (!txt) return;

    adicionarBalaoChat(txt, 'user');
    inp.value = '';

    const apiKey = (document.getElementById('configApiKey')?.value || localStorage.getItem(STORAGE_KEYS.GEMINI_KEY) || '').trim();
    if (apiKey) {
        try {
            const url = 'https://generativelanguage.googleapis.com/v1beta/models/gemini-2.5-flash:generateContent?key=' + apiKey;
            const prompt = 'Você é o Fin IA do Fin Ops. Responda em português direto e amigável: ' + txt +
                ' Dados atuais: Transações: ' + state.transacoes.length + ', Caixinhas: ' + state.caixinhas.length + ', Cartões: ' + state.contasCartoes.length;
            const resp = await fetch(url, {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ contents: [{ parts: [{ text: prompt }] }] })
            });
            if (resp.ok) {
                const d = await resp.json();
                const resposta = d?.candidates?.[0]?.content?.parts?.[0]?.text;
                if (resposta) {
                    adicionarBalaoChat(resposta, 'ia');
                    return;
                }
            }
        } catch (e) {
            console.error('[FinOps Chat IA]', e);
        }
    }

    if (estaEmModoNuvem()) {
        try {
            const respGas = await enviarPostServidor({
                origem: 'frontend',
                acao: 'chat_ia',
                pergunta: txt
            });
            if (respGas && respGas.ok) {
                const dGas = await respGas.json();
                if (dGas && dGas.resposta) {
                    adicionarBalaoChat(dGas.resposta, 'ia');
                    return;
                }
            }
        } catch (e) {
            console.error('[FinOps Chat IA GAS]', e);
        }
    }

    adicionarBalaoChat(
        '📊 Diagnóstico Fin Ops: Seu fluxo financeiro está registrado com ' + state.transacoes.length +
        ' lançamentos neste período. Implante o Codigo_v6_Otimizado.gs ou configure sua chave Gemini IA nas Configurações!',
        'ia'
    );
}

// ============================================================================
// MODAL DE LANÇAMENTO IA (VOZ + FOTO + PDF + TEXTO)
// ============================================================================
function abrirModalRegistro(tipoForcado = '') {
    const m = document.getElementById('modalRegistro');
    if (m) {
        m.classList.remove('hidden');
        m.classList.add('flex');
    }
    state.tipoForcadoTemp = tipoForcado;
    window.tipoForcadoTemp = tipoForcado;

    const badgeTipo = document.getElementById('modalTipoForcadoBadge');
    if (badgeTipo) {
        if (tipoForcado) {
            badgeTipo.innerText = tipoForcado;
            badgeTipo.classList.remove('hidden');
        } else {
            badgeTipo.classList.add('hidden');
        }
    }
}

function fecharModalRegistro() {
    pararGravacaoSeAtiva(false);
    const m = document.getElementById('modalRegistro');
    if (m) {
        m.classList.add('hidden');
        m.classList.remove('flex');
    }
    const promptInp = document.getElementById('modalPromptInput');
    if (promptInp) promptInp.value = '';
    const fileInp = document.getElementById('modalFileInput');
    if (fileInp) fileInp.value = '';

    state.media.modalFileBase64 = null;
    state.media.modalFileMime = null;
    state.media.audioGravadoBase64 = null;
    state.tipoForcadoTemp = '';

    document.getElementById('modalFileIndicator')?.classList.add('hidden');
    document.getElementById('badgeAudioPronto')?.classList.add('hidden');
}

function detectarIntencaoPagamentoBoletoLocal(texto) {
    const t = normalizarTextoSimples(texto);
    if (!t) return false;
    const temVerboPago = /\b(paguei|pagoo|pago|pagamento|quitar|quitei|dar baixa|dei baixa|baixar|baixa|liquidar|liquidei)\b/.test(t);
    const temAlvoConta = /\b(boleto|fatura|conta|aluguel|energia|luz|agua|internet|cartao|parcela)\b/.test(t);
    return (temVerboPago && temAlvoConta) || /^(paguei|dei baixa|dar baixa|quitei)\b/.test(t);
}

function darBaixaBoletoPorTextoLocal(textoOuAlvo, valorInformado = 0) {
    const alvoNorm = normalizarTextoSimples(textoOuAlvo)
        .replace(/\b(eu|ja|havia|tinha|paguei|pagoo|pago|pagamento|dar|dei|baixa|quitar|quitei|liquidar|liquidei|o|a|os|as|do|da|dos|das|no|na|de|um|uma|boleto|fatura|conta)\b/g, ' ')
        .replace(/\s+/g, ' ')
        .trim();
    const tokens = alvoNorm.split(' ').filter(w => w.length >= 2);

    let melhorIdx = -1;
    let melhorScore = 0;
    state.compromissos.forEach((c, idx) => {
        if (ehAssinaturaRecorrenteEstrita(c)) return;
        const dNorm = normalizarTextoSimples(c.desc || '');
        let score = 0;
        if (alvoNorm && dNorm.includes(alvoNorm)) score += 10;
        tokens.forEach(tk => { if (dNorm.includes(tk)) score += 3; });
        if (score > melhorScore) {
            melhorScore = score;
            melhorIdx = idx;
        }
    });

    if (melhorIdx === -1) {
        const boletos = state.compromissos.filter(c => !ehAssinaturaRecorrenteEstrita(c));
        if (boletos.length === 1) {
            melhorIdx = state.compromissos.findIndex(c => !ehAssinaturaRecorrenteEstrita(c));
        }
    }

    const dataHojeBR = new Date().toLocaleDateString('pt-BR');
    if (melhorIdx !== -1) {
        const comp = state.compromissos[melhorIdx];
        const valFinal = valorInformado > 0 ? valorInformado : (Number(comp.valor) || 0);
        state.compromissos.splice(melhorIdx, 1);
        state.transacoes.unshift({
            id: 'BOL-' + Date.now(),
            data: dataHojeBR,
            tipo: 'Despesa',
            categoria: classificarCategoriaOficial('Pgto ' + comp.desc, 'Despesa', 'Moradia'),
            descricao: 'Pgto ' + comp.desc,
            valor: valFinal,
            pagamento: 'Boleto Pago',
            status: 'Pago',
            membro: 'Principal'
        });
        return { desc: comp.desc, valor: valFinal };
    } else if (valorInformado > 0) {
        const descFallback = 'Pgto ' + (alvoNorm || 'Boleto / Fatura');
        state.transacoes.unshift({
            id: 'BOL-' + Date.now(),
            data: dataHojeBR,
            tipo: 'Despesa',
            categoria: classificarCategoriaOficial(descFallback, 'Despesa', 'Moradia'),
            descricao: descFallback,
            valor: valorInformado,
            pagamento: 'Boleto Pago',
            status: 'Pago',
            membro: 'Principal'
        });
        return { desc: descFallback, valor: valorInformado };
    }
    return null;
}

async function processarRegistroIA() {
    const texto = (document.getElementById('modalPromptInput')?.value || '').trim();
    const btn = document.getElementById('btnModalProcessar');

    if (!texto && !state.media.modalFileBase64 && !state.media.audioGravadoBase64) {
        mostrarToast('Digite um lançamento, grave um áudio ou anexe uma foto/PDF.', 'warn');
        return;
    }

    if (btn) {
        btn.innerHTML = '<i class="fa-solid fa-spinner animate-spin"></i> Processando com Gemini...';
        btn.disabled = true;
    }

    const apiKey = (document.getElementById('configApiKey')?.value || localStorage.getItem(STORAGE_KEYS.GEMINI_KEY) || '').trim();
    const dataHojeBR = new Date().toLocaleDateString('pt-BR');
    const audioMime = state.media.audioGravadoMime || 'audio/mp4';

    try {
        // 0. Baixa / pagamento de boleto ou fatura via texto
        if (!state.media.modalFileBase64 && !state.media.audioGravadoBase64 && detectarIntencaoPagamentoBoletoLocal(texto)) {
            const matchValBol = texto.match(/(\d+(?:[.,]\d{1,2})?)/);
            const valBol = matchValBol ? parsearValorBR(matchValBol[1]) : 0;
            darBaixaBoletoPorTextoLocal(texto, valBol);
            if (estaEmModoNuvem()) {
                await enviarPostServidor({
                    origem: 'frontend',
                    acao: 'pagar_boleto',
                    descricao: texto,
                    valor: valBol
                });
            }
            salvarBancoLocal();
            triggerRefresh();
            fecharModalRegistro();
            mostrarToast('Baixa de boleto/fatura registrada!', 'ok');
            return;
        }

        // 1. Se tiver chave Gemini configurada no navegador
        if (apiKey && (state.media.modalFileBase64 || state.media.audioGravadoBase64 || texto)) {
            const instrucaoPrioritariaNota = state.media.modalFileBase64
                ? 'INSTRUÇÃO PRIORITÁRIA PARA FOTO DE CUPOM FISCAL / NOTA: Há uma imagem anexada. Mesmo que o usuário NÃO tenha digitado nenhum texto, leia diretamente a imagem da nota fiscal/cupom e extraia obrigatoriamente: 1. Valor Total pago (campo "valor" numérico), 2. Data da emissão/compra em DD/MM/AAAA (campo "data", ou use ' + dataHojeBR + ' se ilegível), 3. Nome do Estabelecimento/Loja ou resumo principal da compra (campo "descricao"), e classifique na categoria oficial mais adequada (campo "categoria"). '
                : '';

            const prompt = instrucaoPrioritariaNota +
                'Extraia os dados financeiros e retorne ESTRITAMENTE em formato JSON puro. ' +
                'Categorias Oficiais de Receita: Sustento e Ofertas, Salário e Serviços, Doações e Presentes, Rendimentos, Reembolsos. ' +
                'Categorias Oficiais de Despesa: Moradia, Alimentação, Lazer e Restaurantes, Transporte, Saúde, Educação, Ministério e Doações, Cuidados Pessoais, Imprevistos e Taxas. ' +
                'ATENÇÃO: NUNCA use "Alimentação" como padrão genérico! Ofertas/dízimos enviados para missionários ou igreja são SEMPRE "acao":"despesa" e "categoria":"Ministério e Doações". ' +
                'Se o usuário informar que pagou/quitou um boleto ou fatura, retorne {"acao":"pagar_boleto","descricao":"nome da conta/fatura","valor":0.00}. ' +
                'Se for fatura de cartão com múltiplos itens, retorne {"acao":"fatura_lote","transacoes":[{"data":"DD/MM/AAAA","categoria":"...","descricao":"...","valor":0.00,"metodo":"Cartão de Crédito"}]}. ' +
                'Para cupom fiscal, nota, áudio ou texto de lançamento único, retorne: {"acao":"despesa"|"receita","data":"DD/MM/AAAA","categoria":"...","descricao":"Estabelecimento / Item","valor":0.00,"metodo":"PIX|Cartão de Crédito|Cartão de Débito"}.';

            const textoContexto = texto
                ? 'Texto do usuário: "' + texto + '"'
                : 'Nenhum texto digitado. Extraia todos os dados diretamente da imagem do cupom fiscal/nota ou áudio anexado.';

            const parts = [{ text: prompt + '\n' + textoContexto }];

            if (state.media.audioGravadoBase64) {
                parts.push({ inlineData: { mimeType: audioMime, data: state.media.audioGravadoBase64 } });
            } else if (state.media.modalFileBase64) {
                parts.push({ inlineData: { mimeType: state.media.modalFileMime || 'image/jpeg', data: state.media.modalFileBase64 } });
            }

            const url = 'https://generativelanguage.googleapis.com/v1beta/models/gemini-2.5-flash:generateContent?key=' + apiKey;
            const resp = await fetch(url, {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({
                    contents: [{ parts }],
                    generationConfig: { responseMimeType: 'application/json', temperature: 0.1 }
                })
            });

            if (resp.ok) {
                const resData = await resp.json();
                const rawTxt = resData?.candidates?.[0]?.content?.parts?.[0]?.text || '{}';
                const iniJson = rawTxt.indexOf('{');
                const fimJson = rawTxt.lastIndexOf('}');
                const limpo = (iniJson !== -1 && fimJson > iniJson) ? rawTxt.substring(iniJson, fimJson + 1) : rawTxt.trim();
                const obj = JSON.parse(limpo);

                if (obj.acao === 'pagar_boleto') {
                    darBaixaBoletoPorTextoLocal(obj.descricao || texto, parseFloat(obj.valor) || 0);
                    if (estaEmModoNuvem()) {
                        await enviarPostServidor({
                            origem: 'frontend',
                            acao: 'pagar_boleto',
                            descricao: obj.descricao || texto,
                            valor: parseFloat(obj.valor) || 0
                        });
                    }
                } else if (obj.acao === 'fatura_lote' && Array.isArray(obj.transacoes)) {
                    for (let i = 0; i < obj.transacoes.length; i++) {
                        const tx = obj.transacoes[i];
                        const descItem = tx.descricao || 'Item Fatura';
                        const catItem = classificarCategoriaOficial(descItem, 'Despesa', tx.categoria);
                        const novaTx = {
                            id: 'FAT-' + Date.now() + '-' + i,
                            data: tx.data || dataHojeBR,
                            tipo: 'Despesa',
                            categoria: catItem,
                            descricao: descItem,
                            valor: parseFloat(tx.valor) || 0,
                            pagamento: tx.metodo || 'Cartão de Crédito',
                            status: 'Confirmado',
                            membro: 'Principal'
                        };
                        state.transacoes.unshift(novaTx);
                        if (estaEmModoNuvem()) {
                            await enviarPostServidor({
                                origem: 'frontend',
                                acao: 'nova_operacao',
                                dados: {
                                    acao: 'despesa',
                                    data: novaTx.data,
                                    categoria: novaTx.categoria,
                                    descricao: novaTx.descricao,
                                    valor: novaTx.valor,
                                    metodo: novaTx.pagamento
                                }
                            });
                        }
                    }
                } else {
                    const descFinal = obj.descricao || texto || 'Cupom Fiscal / Lançamento';
                    const tipoBase = (obj.acao === 'receita' || state.tipoForcadoTemp === 'Receita') ? 'Receita' : 'Despesa';
                    const tipoFinal = detectarTipoSemantico(descFinal + ' ' + texto, tipoBase, obj.categoria);
                    const catFinal = classificarCategoriaOficial(descFinal + ' ' + texto, tipoFinal, obj.categoria);

                    const mParcLocal = (texto + ' ' + descFinal).match(/(\d{1,2})\s*x/i) || (texto + ' ' + descFinal).match(/(\d{1,2})\s*parcelas/i);
                    const totalParc = parseInt(obj.total_parcelas, 10) || (mParcLocal ? parseInt(mParcLocal[1], 10) : 1);
                    const mAtualLocal = (texto + ' ' + descFinal).match(/(\d{1,2})\s*(?:a|ª|o|º)?\s*parcela/i);
                    const parcAtual = parseInt(obj.parcela_atual, 10) || (mAtualLocal ? parseInt(mAtualLocal[1], 10) : 1);
                    const ehParc = totalParc > 1 && tipoFinal === 'Despesa';

                    const metodoFinal = ehParc ? (obj.metodo && obj.metodo !== 'PIX' ? obj.metodo : 'Cartão de Crédito') : (obj.metodo || 'PIX');
                    const valorBruto = parseFloat(obj.valor) || 0;
                    const temValorPorParcela = /\d{1,2}\s*x\s*de\s*(?:r\$\s*)?\d/i.test(texto);
                    const valorFinalTx = (ehParc && !temValorPorParcela && !obj.valor_parcela) ? Number((valorBruto / totalParc).toFixed(2)) : valorBruto;

                    const novaTx = {
                        id: 'TX-' + Date.now(),
                        data: obj.data || dataHojeBR,
                        tipo: tipoFinal,
                        categoria: catFinal,
                        descricao: ehParc ? `${descFinal.replace(/\(\d+\/\d+\)/g, '').trim()} (${parcAtual}/${totalParc})` : descFinal,
                        valor: valorFinalTx,
                        pagamento: metodoFinal,
                        status: 'Confirmado',
                        membro: localStorage.getItem(STORAGE_KEYS.USER_NAME) || 'Principal'
                    };
                    state.transacoes.unshift(novaTx);

                    if (ehParc) {
                        const h = new Date();
                        const mStr = String(h.getMonth() + 1).padStart(2, '0');
                        const aStr = String(h.getFullYear());
                        state.compromissos.push({
                            desc: descFinal.replace(/\(\d+\/\d+\)/g, '').trim(),
                            valor: valorFinalTx,
                            dia: 'Dia 10',
                            frequencia: `Parcelado ${parcAtual}/${totalParc} (${mStr}/${aStr}) • ${metodoFinal}`,
                            assinatura: false,
                            parcelado: true,
                            parcela_atual: parcAtual,
                            total_parcelas: totalParc,
                            mes_ref: h.getMonth() + 1,
                            ano_ref: h.getFullYear(),
                            cartao: metodoFinal
                        });
                    }

                    if (estaEmModoNuvem()) {
                        await enviarPostServidor({
                            origem: 'frontend',
                            acao: 'nova_operacao',
                            dados: {
                                acao: tipoFinal === 'Receita' ? 'receita' : 'despesa',
                                data: novaTx.data,
                                categoria: novaTx.categoria,
                                descricao: descFinal.replace(/\(\d+\/\d+\)/g, '').trim(),
                                valor: valorFinalTx,
                                metodo: novaTx.pagamento,
                                parcelado: ehParc,
                                parcela_atual: parcAtual,
                                total_parcelas: totalParc
                            }
                        });
                    }
                }

                salvarBancoLocal();
                triggerRefresh();
                fecharModalRegistro();
                mostrarToast('Lançamento processado com IA!', 'ok');
                return;
            }
        }

        // 2. Modo Nuvem (Apps Script com chamarGemini no backend)
        if (estaEmModoNuvem() && (state.media.modalFileBase64 || state.media.audioGravadoBase64 || texto)) {
            let anexoPayload = null;
            if (state.media.audioGravadoBase64) {
                anexoPayload = { mimeType: audioMime, base64: state.media.audioGravadoBase64 };
            } else if (state.media.modalFileBase64) {
                anexoPayload = { mimeType: state.media.modalFileMime || 'image/jpeg', base64: state.media.modalFileBase64 };
            }

            await enviarPostServidor({
                origem: 'frontend',
                acao: 'processar_ia',
                texto: texto,
                membro: localStorage.getItem(STORAGE_KEYS.USER_NAME) || 'Web App',
                anexo: anexoPayload
            });
            await carregarDadosServidor(true);
            fecharModalRegistro();
            mostrarToast('Enviado para o servidor Fin Ops!', 'ok');
            return;
        }

        // 3. Fallback Determinístico Local
        const mParcFb = texto.match(/(\d{1,2})\s*(?:x|vezes|parcelas)/i);
        const totalParcFb = mParcFb ? Math.max(1, parseInt(mParcFb[1], 10)) : 1;
        const mAtualFb = texto.match(/(?:estou na|na|parcela)\s*(\d{1,2})\s*(?:a|ª|o|º)?/i) || texto.match(/(\d{1,2})\s*(?:a|ª)\s*parcela/i);
        const parcAtualFb = mAtualFb ? Math.min(totalParcFb, Math.max(1, parseInt(mAtualFb[1], 10))) : 1;

        const textoSemParcela = texto
            .replace(/\d{1,2}\s*(?:x|vezes|parcelas)\b/gi, ' ')
            .replace(/\d{1,2}\s*(?:a|ª|o|º)\s*parcela/gi, ' ')
            .replace(/parcela\s*\d{1,2}(?:\/\d{1,2})?/gi, ' ');
        const matchVal = textoSemParcela.match(/(\d+(?:[.,]\d{1,2})?)/);
        const valBrutoFb = matchVal ? parsearValorBR(matchVal[1]) : 0;
        const temReceita = state.tipoForcadoTemp === 'Receita' || /\b(recebi|salario|rendimento|reembolso)\b/i.test(texto);
        const tipoLocal = detectarTipoSemantico(texto, temReceita ? 'Receita' : 'Despesa', '');
        const descLocal = textoSemParcela.replace(/(\d+(?:[.,]\d{1,2})?)/, '').replace(/\b(em|de|por|na|no|estou)\b/gi, ' ').replace(/\s+/g, ' ').trim() || 'Lançamento';
        const catLocal = classificarCategoriaOficial(texto, tipoLocal, '');

        if (valBrutoFb > 0) {
            const ehParcLocal = totalParcFb > 1 && tipoLocal === 'Despesa';
            const ehValorParcelaExplicito = /\d{1,2}\s*x\s*de\s*(?:r\$\s*)?\d/i.test(texto);
            const valFinalLocal = (ehParcLocal && !ehValorParcelaExplicito) ? Number((valBrutoFb / totalParcFb).toFixed(2)) : valBrutoFb;
            const metodoLocal = ehParcLocal ? 'Cartão de Crédito' : (/debito/i.test(texto) ? 'Cartão de Débito' : (/cartao|credito/i.test(texto) ? 'Cartão de Crédito' : 'PIX'));

            state.transacoes.unshift({
                id: 'TX-' + Date.now(),
                data: dataHojeBR,
                tipo: tipoLocal,
                categoria: catLocal,
                descricao: ehParcLocal ? `${descLocal} (${parcAtualFb}/${totalParcFb})` : descLocal,
                valor: valFinalLocal,
                pagamento: metodoLocal,
                status: 'Confirmado',
                membro: localStorage.getItem(STORAGE_KEYS.USER_NAME) || 'Principal'
            });

            if (ehParcLocal) {
                const h = new Date();
                const mStr = String(h.getMonth() + 1).padStart(2, '0');
                const aStr = String(h.getFullYear());
                state.compromissos.push({
                    desc: descLocal,
                    valor: valFinalLocal,
                    dia: 'Dia 10',
                    frequencia: `Parcelado ${parcAtualFb}/${totalParcFb} (${mStr}/${aStr}) • ${metodoLocal}`,
                    assinatura: false,
                    parcelado: true,
                    parcela_atual: parcAtualFb,
                    total_parcelas: totalParcFb,
                    mes_ref: h.getMonth() + 1,
                    ano_ref: h.getFullYear(),
                    cartao: metodoLocal
                });
            }

            salvarBancoLocal();
            triggerRefresh();
            mostrarToast(`${tipoLocal} registrada localmente!`, 'ok');
        } else {
            mostrarToast('Não encontrei um valor numérico. Ex: "Uber 25 no pix".', 'warn');
        }

        fecharModalRegistro();
    } catch (e) {
        console.error('[FinOps AI Capture]', e);
        mostrarToast('Erro ao processar lançamento. Tente novamente.', 'err');
    } finally {
        if (btn) {
            btn.innerHTML = '<i class="fa-solid fa-paper-plane"></i> Processar e Sincronizar';
            btn.disabled = false;
        }
    }
}

async function removerTransacaoServidor(id, idxFallback) {
    // Corrige bug quando filtroMembroAtual está ativo: busca por ID real antes do índice
    let realIdx = state.transacoes.findIndex(t => String(t.id) === String(id));
    if (realIdx === -1 && typeof idxFallback === 'number' && idxFallback >= 0 && idxFallback < state.transacoes.length) {
        realIdx = idxFallback;
    }
    if (realIdx !== -1) {
        state.transacoes.splice(realIdx, 1);
    }

    salvarBancoLocal();
    triggerRefresh();
    mostrarToast('Lançamento excluído.', 'ok');

    if (estaEmModoNuvem()) {
        await enviarPostServidor({ origem: 'frontend', acao: 'deletar_item', id });
    }
}

    Object.assign(F, { adicionarBalaoChat, gerarDiagnosticoRapidoChat, enviarMensagemChatIA, abrirModalRegistro, fecharModalRegistro, detectarIntencaoPagamentoBoletoLocal, darBaixaBoletoPorTextoLocal, processarRegistroIA, removerTransacaoServidor });
})(window.FinOps = window.FinOps || {});
