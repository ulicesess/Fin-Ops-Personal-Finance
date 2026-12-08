(function (F) {
    'use strict';
    const { CATEGORIAS_RECEITA, CATEGORIAS_DESPESA, state } = F;

// ============================================================================
// A.R.G.O.S. FIN-OPS — UTILITÁRIOS, PARSERS E CLASSIFICAÇÃO SEMÂNTICA OFICIAL
// ============================================================================


function escapeHtml(str) {
    return String(str ?? '')
        .replace(/&/g, '&amp;')
        .replace(/</g, '&lt;')
        .replace(/>/g, '&gt;')
        .replace(/"/g, '&quot;')
        .replace(/'/g, '&#39;');
}

function escapeJsAttr(str) {
    return String(str ?? '').replace(/\\/g, '\\\\').replace(/'/g, "\\'");
}

function parsearValorBR(val) {
    if (typeof val === 'number') return isNaN(val) ? 0 : val;
    if (val === null || val === undefined) return 0;
    let s = String(val).replace(/[R$\s]/g, '').trim();
    if (!s) return 0;
    if (s.includes(',') && s.includes('.')) s = s.replace(/\./g, '').replace(',', '.');
    else if (s.includes(',')) s = s.replace(',', '.');
    const n = parseFloat(s);
    return isNaN(n) ? 0 : n;
}

function formatarDataPlanilha(valorData) {
    if (!valorData) return new Date().toLocaleDateString('pt-BR');
    const str = String(valorData).trim();
    if (/^\d{2}\/\d{2}\/\d{4}$/.test(str)) return str;
    const m = str.match(/^(\d{4})-(\d{2})-(\d{2})/);
    if (m) return m[3] + '/' + m[2] + '/' + m[1];
    const dt = new Date(str);
    return isNaN(dt.getTime()) ? str : dt.toLocaleDateString('pt-BR');
}

function normalizarTextoSimples(str) {
    return String(str || '')
        .toLowerCase()
        .normalize('NFD')
        .replace(/[\u0300-\u036f]/g, '')
        .trim();
}

function normalizarTipo(tStr) {
    const t = normalizarTextoSimples(tStr);
    return (t === 'receita' || t === 'entrada') ? 'Receita' : 'Despesa';
}

function detectarTipoSemantico(descricaoOuTexto, tipoOriginal, catOriginal) {
    const txt = normalizarTextoSimples(descricaoOuTexto);
    const cat = normalizarTextoSimples(catOriginal);
    const temMissionarioOuDizimo = /\b(dizimo|dizimos|missionario|missionarios|missionaria|missoes|oferta para|oferta pro|oferta na igreja|ofertei|dei oferta|enviei oferta|mandei oferta|contribuicao)\b/.test(txt);
    const temRecebimentoExplicito = /\b(recebi|entrou|depositaram|ganhei|me mandaram|me enviaram)\b/.test(txt);
    if (temMissionarioOuDizimo && !temRecebimentoExplicito) {
        return 'Despesa';
    }
    if (cat.includes('ministerio')) return 'Despesa';
    return normalizarTipo(tipoOriginal);
}

function classificarCategoriaOficial(textoOuDesc, tipo, catSugerida) {
    const ehRec = normalizarTipo(tipo) === 'Receita';
    const listaValida = ehRec ? CATEGORIAS_RECEITA : CATEGORIAS_DESPESA;
    const sugNorm = normalizarTextoSimples(catSugerida);
    const txt = normalizarTextoSimples((textoOuDesc || '') + ' ' + (catSugerida || ''));

    if (sugNorm && sugNorm !== 'alimentacao' && sugNorm !== 'geral' && sugNorm !== 'outros') {
        for (let i = 0; i < listaValida.length; i++) {
            if (normalizarTextoSimples(listaValida[i]) === sugNorm) return listaValida[i];
        }
    }

    if (ehRec) {
        if (/\b(sustento|oferta|ofertas|apoio ministerial|mantenedor|igreja)\b/.test(txt)) return 'Sustento e Ofertas';
        if (/\b(doacao|doacoes|presente|presentes|mimo|ajuda)\b/.test(txt)) return 'Doações e Presentes';
        if (/\b(rendimento|rendimentos|dividendo|dividendos|juros|cdb|selic|tesouro|investimento|lucro)\b/.test(txt)) return 'Rendimentos';
        if (/\b(reembolso|reembolsos|estorno|devolucao|cashback)\b/.test(txt)) return 'Reembolsos';
        return 'Salário e Serviços';
    }

    if (/\b(dizimo|dizimos|oferta|ofertas|missionario|missionarios|missionaria|missoes|igreja|ministerio|seminario|doacao|doacoes|caridade|social)\b/.test(txt)) {
        return 'Ministério e Doações';
    }
    if (/\b(uber|99pop|99|taxi|onibus|metro|passagem|combustivel|gasolina|etanol|diesel|posto|ipiranga|shell|br|estacionamento|pedagio|oficina|mecanico|pneu|oleo|carro|moto|transporte)\b/.test(txt)) {
        return 'Transporte';
    }
    if (/\b(aluguel|condominio|energia|luz|enel|cemig|cpfl|copel|neoenergia|agua|sabesp|saneago|copasa|internet|wifi|fibra|claro|vivo|tim|oi|gas|ultragaz|iptu|moradia|casa|apartamento|reforma|boleto|fatura)\b/.test(txt)) {
        return 'Moradia';
    }
    if (/\b(farmacia|drogaria|droga|raia|drogasil|pacheco|pague menos|panvel|remedio|medicamento|medico|consulta|exame|hospital|clinica|dentista|odonto|psicologo|terapia|plano de saude|unimed|amil|sulamerica|saude)\b/.test(txt)) {
        return 'Saúde';
    }
    if (/\b(curso|cursos|livro|livros|faculdade|escola|colegio|universidade|mensalidade|treinamento|workshop|aula|idioma|ingles|udemy|alura|educacao|papelaria)\b/.test(txt)) {
        return 'Educação';
    }
    if (/\b(barbeiro|barbearia|cabelo|salao|manicure|pedicure|estetica|perfume|cosmetico|boticario|natura|sephora|academia|smartfit|bluefit|roupa|roupas|camisa|calca|sapato|tenis|vestuario|renner|riachuelo|cea|zara|shein|cuidados pessoais)\b/.test(txt)) {
        return 'Cuidados Pessoais';
    }
    if (/\b(ifood|rappi|delivery|restaurante|lanchonete|lanche|hamburguer|burger|mcdonalds|bk|pizza|pizzaria|sushi|japones|churrasco|bar|pub|cafeteria|sorvete|acai|cinema|ingresso|show|passeio|viagem|hotel|airbnb|lazer|netflix|spotify|prime|disney|youtube|hbo|globoplay|apple|assinatura|streaming|jogos|steam|playstation|xbox)\b/.test(txt)) {
        return 'Lazer e Restaurantes';
    }
    if (/\b(mercado|supermercado|hipermercado|atacadao|assai|carrefour|pao de acucar|extra|dia|padaria|panificadora|feira|hortifruti|sacolao|acougue|peixaria|mantimentos|compras do mes|alimentacao|almoco|jantar|cafe)\b/.test(txt)) {
        return 'Alimentação';
    }
    if (/\b(multa|juros|tarifa|taxa|iof|imposto|darf|ipva|cartorio|conserto|emergencia|imprevisto)\b/.test(txt)) {
        return 'Imprevistos e Taxas';
    }

    for (let j = 0; j < CATEGORIAS_DESPESA.length; j++) {
        if (normalizarTextoSimples(CATEGORIAS_DESPESA[j]) === sugNorm) return CATEGORIAS_DESPESA[j];
    }
    return 'Imprevistos e Taxas';
}

function ehGastoSuperfluo(t) {
    if (!t || t.tipo !== 'Despesa') return false;
    const cat = classificarCategoriaOficial(t.descricao, t.tipo, t.categoria);
    const desc = normalizarTextoSimples(t.descricao || '');
    if (/\b(boleto|fatura|pgto|pagamento|conta de|aluguel|condominio|energia|luz|agua|internet|gas|iptu|ipva|dizimo|oferta|missionario|igreja|faculdade|escola|mensalidade|plano de saude|consulta|exame|farmacia|remedio|supermercado|mercado|feira|hortifruti|atacadao|padaria)\b/.test(desc)) {
        return false;
    }
    if (cat === 'Moradia' || cat === 'Saúde' || cat === 'Educação' || cat === 'Ministério e Doações') {
        return false;
    }
    if (cat === 'Lazer e Restaurantes' || cat === 'Cuidados Pessoais') {
        return true;
    }
    if (/\b(ifood|rappi|delivery|lanche|hamburguer|pizza|sushi|restaurante|bar|cerveja|chopp|cinema|shopping|passeio|viagem|doce|sorvete|acai|cafeteria|shein|shopee|mercado livre|jogo|steam)\b/.test(desc)) {
        return true;
    }
    return false;
}

function ehAssinaturaRecorrenteEstrita(r) {
    if (!r) return false;
    const freqNorm = normalizarTextoSimples(r.frequencia || '');
    const descNorm = normalizarTextoSimples(r.desc || '');
    if (Boolean(r.assinatura) === true || freqNorm.includes('assinatura')) {
        return true;
    }
    if (freqNorm === 'boleto' || /\b(boleto|fatura|aluguel|condominio|energia|luz|agua|iptu|ipva|emprestimo|parcela)\b/.test(descNorm)) {
        return false;
    }
    return /\b(netflix|spotify|prime|amazon|disney|youtube|apple|icloud|globo|globoplay|hbo|max|chatgpt|openai|claude|cursor|deezer|crunchyroll|canva|adobe|office|microsoft 365|playstation|xbox|nintendo|streaming)\b/.test(descNorm);
}

function formatarMoedaBR(valor) {
    return (Number(valor) || 0).toLocaleString('pt-BR', {
        minimumFractionDigits: 2,
        maximumFractionDigits: 2
    });
}

function obterCorTextoGrafico() {
    return state.temaAtual === 'dark' ? '#F6EFE4' : '#1E1E1E';
}

function obterCorGradeGrafico() {
    return state.temaAtual === 'dark' ? 'rgba(246, 239, 228, 0.08)' : 'rgba(30, 30, 30, 0.08)';
}

function mostrarToast(mensagem, tipo = 'ok', duracaoMs = 3200) {
    const container = document.getElementById('finopsToastContainer');
    if (!container) return;

    const icone = tipo === 'err'
        ? 'fa-circle-xmark text-red-400'
        : tipo === 'warn'
            ? 'fa-triangle-exclamation text-[#D96234]'
            : 'fa-circle-check text-emerald-400';

    const el = document.createElement('div');
    el.className = `finops-toast toast-${tipo}`;
    el.innerHTML = `<i class="fa-solid ${icone} text-sm shrink-0"></i><span class="leading-snug">${escapeHtml(mensagem)}</span>`;
    container.appendChild(el);

    setTimeout(() => {
        el.style.opacity = '0';
        el.style.transform = 'translateY(-8px) scale(0.96)';
        el.style.transition = 'all 0.2s ease';
        setTimeout(() => el.remove(), 220);
    }, duracaoMs);
}

    Object.assign(F, { escapeHtml, escapeJsAttr, parsearValorBR, formatarDataPlanilha, normalizarTextoSimples, normalizarTipo, detectarTipoSemantico, classificarCategoriaOficial, ehGastoSuperfluo, ehAssinaturaRecorrenteEstrita, formatarMoedaBR, obterCorTextoGrafico, obterCorGradeGrafico, mostrarToast });
})(window.FinOps = window.FinOps || {});
