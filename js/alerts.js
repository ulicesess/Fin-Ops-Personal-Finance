(function (F) {
    'use strict';
    const { state, estaEmModoNuvem, obterMetaMensal, enviarPostServidor, calcularMovimentacaoDetalhadaCartoes, extrairDiaCompromissoNoMes, normalizarTextoSimples, ehAssinaturaRecorrenteEstrita, formatarMoedaBR, escapeHtml, mostrarToast } = F;

// ============================================================================
// A.R.G.O.S. FIN-OPS — CENTRAL DE ALERTAS INTELIGENTES & RADAR TELEGRAM
// ============================================================================


function gerarListaAlertasAtivos(saidasMesAtual = 0) {
    const alertas = [];
    const movPorCartao = calcularMovimentacaoDetalhadaCartoes();

    // 1. Limites de Cartões & Cheque Especial
    state.contasCartoes.forEach((c, idx) => {
        const isDeb = normalizarTextoSimples(c.tipo).includes('debito');
        const lim = Number(c.limite_total) > 0 ? Number(c.limite_total) : (Number(c.saldo_atual) || 0);
        const mov = movPorCartao[idx] || { gastoMes: 0, faturaFechadaPendente: 0, retidoParcelas: 0, entradasConta: 0, ajusteCalibragem: 0, chequeLimite: 0, chequeUsado: 0, chequeDisponivel: 0, chequeEstourado: 0, emChequeEspecial: false };

        if (isDeb) {
            const saldoAtual = lim + mov.entradasConta - mov.gastoMes + (mov.ajusteCalibragem || 0);
            if (saldoAtual < 0) {
                if (mov.chequeLimite > 0) {
                    if (mov.chequeEstourado > 0) {
                        alertas.push({
                            nivel: 'critico',
                            icone: 'fa-skull-crossbones',
                            titulo: 'Cheque Especial Estourado: ' + c.nome_conta,
                            detalhe: 'Déficit de R$ ' + formatarMoedaBR(Math.abs(saldoAtual)) + ' ultrapassou o limite do Cheque Especial (R$ ' + formatarMoedaBR(mov.chequeLimite) + ').'
                        });
                    } else {
                        alertas.push({
                            nivel: 'critico',
                            icone: 'fa-triangle-exclamation',
                            titulo: 'Cheque Especial Ativo: ' + c.nome_conta,
                            detalhe: 'Seu débito acabou! Puxou R$ ' + formatarMoedaBR(mov.chequeUsado) + ' do Cheque Especial (restam R$ ' + formatarMoedaBR(mov.chequeDisponivel) + ' de R$ ' + formatarMoedaBR(mov.chequeLimite) + ').'
                        });
                    }
                } else {
                    alertas.push({
                        nivel: 'critico',
                        icone: 'fa-building-columns',
                        titulo: 'Saldo Negativo na Conta: ' + c.nome_conta,
                        detalhe: 'Conta em -R$ ' + formatarMoedaBR(Math.abs(saldoAtual)) + '. Regularize ou configure o Cheque Especial.'
                    });
                }
            }
        } else if (lim > 0) {
            const disp = lim - (mov.gastoMes + (mov.faturaFechadaPendente || 0) + mov.retidoParcelas) + (mov.ajusteCalibragem || 0);
            const usado = Math.max(0, lim - disp);
            const pct = Math.round((usado / lim) * 100);
            if (disp < 0) {
                alertas.push({
                    nivel: 'critico',
                    icone: 'fa-credit-card',
                    titulo: 'Limite Excedido: ' + c.nome_conta,
                    detalhe: 'Comprometido em R$ ' + formatarMoedaBR(usado) + ' (ultrapassou em +R$ ' + formatarMoedaBR(Math.abs(disp)) + ').'
                });
            } else if (pct >= 80) {
                alertas.push({
                    nivel: 'aviso',
                    icone: 'fa-triangle-exclamation',
                    titulo: 'Cartão em ' + pct + '% do Limite: ' + c.nome_conta,
                    detalhe: 'Restam R$ ' + formatarMoedaBR(disp) + ' disponíveis (fatura + parcelas).'
                });
            }
        }
    });

    // 2. Boletos Vencidos ou Prestes a Vencer (Hoje e próximos 3 dias)
    const hoje = new Date();
    hoje.setHours(0, 0, 0, 0);
    (state.compromissos || []).forEach(comp => {
        if (ehAssinaturaRecorrenteEstrita(comp)) return;
        if (normalizarTextoSimples(comp.status || '').includes('pago')) return;
        const diaVenc = extrairDiaCompromissoNoMes(comp, hoje.getMonth(), hoje.getFullYear());
        if (!diaVenc) return;
        const dtVenc = new Date(hoje.getFullYear(), hoje.getMonth(), diaVenc);
        dtVenc.setHours(0, 0, 0, 0);
        const diff = Math.round((dtVenc.getTime() - hoje.getTime()) / 86400000);

        if (diff < 0 && diff >= -15) {
            alertas.push({
                nivel: 'critico',
                icone: 'fa-calendar-xmark',
                titulo: 'Boleto Vencido há ' + Math.abs(diff) + ' dia(s): ' + comp.desc,
                detalhe: 'Valor: R$ ' + formatarMoedaBR(comp.valor) + ' • Vencimento era ' + comp.dia
            });
        } else if (diff === 0) {
            alertas.push({
                nivel: 'critico',
                icone: 'fa-bell',
                titulo: 'Boleto Vence HOJE: ' + comp.desc,
                detalhe: 'Valor: R$ ' + formatarMoedaBR(comp.valor) + ' • Dê baixa no Calendário após pagar!'
            });
        } else if (diff > 0 && diff <= 3) {
            alertas.push({
                nivel: 'aviso',
                icone: 'fa-clock',
                titulo: 'Boleto Vence em ' + diff + ' dia(s): ' + comp.desc,
                detalhe: 'Valor: R$ ' + formatarMoedaBR(comp.valor) + ' (' + comp.dia + ')'
            });
        }
    });

    // 3. Meta Mensal de Gastos (Burn Rate)
    const metaSalva = obterMetaMensal();
    if (metaSalva > 0 && saidasMesAtual > 0) {
        const pctMeta = Math.round((saidasMesAtual / metaSalva) * 100);
        if (saidasMesAtual > metaSalva) {
            alertas.push({
                nivel: 'critico',
                icone: 'fa-fire-burner',
                titulo: 'Meta Mensal Excedida (' + pctMeta + '%)',
                detalhe: 'Saídas de R$ ' + formatarMoedaBR(saidasMesAtual) + ' superaram a meta de R$ ' + formatarMoedaBR(metaSalva) + '.'
            });
        } else if (pctMeta >= 80) {
            alertas.push({
                nivel: 'aviso',
                icone: 'fa-fire',
                titulo: 'Burn Rate em Atenção (' + pctMeta + '% da Meta)',
                detalhe: 'Restam R$ ' + formatarMoedaBR(metaSalva - saidasMesAtual) + ' para o restante do mês.'
            });
        }
    }

    return alertas;
}

function atualizarCentralAlertasUI(saidasMesAtual = 0) {
    const badge = document.getElementById('badgeAlertasCount');
    const listaEl = document.getElementById('listaAlertasAtivosModal');
    const alertas = gerarListaAlertasAtivos(saidasMesAtual);

    if (badge) {
        if (alertas.length > 0) {
            badge.innerText = String(alertas.length);
            badge.classList.remove('hidden');
        } else {
            badge.classList.add('hidden');
        }
    }

    if (listaEl) {
        if (alertas.length === 0) {
            listaEl.innerHTML = `
                <div class="p-6 rounded-2xl bg-input border text-center space-y-2">
                    <i class="fa-solid fa-circle-check text-2xl text-emerald-500"></i>
                    <p class="text-xs font-bold">Tudo em dia no seu Radar Financeiro!</p>
                    <p class="text-[11px] text-muted">Nenhum cartão estourado e nenhum boleto vencido ou vencendo nos próximos 3 dias.</p>
                </div>
            `;
        } else {
            listaEl.innerHTML = alertas.map(a => `
                <div class="p-3.5 rounded-2xl border ${a.nivel === 'critico' ? 'bg-red-500/10 border-red-500/40' : 'bg-[#D96234]/10 border-[#D96234]/40'} flex items-start gap-3">
                    <div class="w-8 h-8 rounded-xl ${a.nivel === 'critico' ? 'bg-red-500 text-white' : 'bg-[#D96234] text-white'} flex items-center justify-center shrink-0 text-xs">
                        <i class="fa-solid ${a.icone}"></i>
                    </div>
                    <div class="text-xs">
                        <strong class="${a.nivel === 'critico' ? 'text-red-500' : 'text-[#D96234]'} font-extrabold block">${escapeHtml(a.titulo)}</strong>
                        <p class="text-muted text-[11px] mt-0.5">${escapeHtml(a.detalhe)}</p>
                    </div>
                </div>
            `).join('');
        }
    }
}

function abrirModalCentralAlertas() {
    let saidasMes = 0;
    const hoje = new Date();
    const mStr = String(hoje.getMonth() + 1).padStart(2, '0');
    const aStr = String(hoje.getFullYear());
    (state.transacoes || []).forEach(t => {
        if (t.tipo === 'Despesa') {
            const p = String(t.data || '').split('/');
            if (p.length === 3 && p[1].padStart(2, '0') === mStr && p[2] === aStr) {
                saidasMes += Number(t.valor) || 0;
            }
        }
    });
    atualizarCentralAlertasUI(saidasMes);
    const m = document.getElementById('modalCentralAlertas');
    if (m) {
        m.classList.remove('hidden');
        m.classList.add('flex');
    }
}

function fecharModalCentralAlertas() {
    const m = document.getElementById('modalCentralAlertas');
    if (m) {
        m.classList.add('hidden');
        m.classList.remove('flex');
    }
}

async function dispararAlertasTelegramWeb() {
    const btn = document.getElementById('btnDispararTelegramModal');
    if (btn) {
        btn.disabled = true;
        btn.innerHTML = '<i class="fa-solid fa-spinner animate-spin"></i> Enviando Radar para o Telegram...';
    }
    try {
        if (estaEmModoNuvem()) {
            await enviarPostServidor({
                origem: 'frontend',
                acao: 'disparar_alertas_telegram'
            });
            mostrarToast('Radar financeiro enviado para o Telegram!', 'ok');
        } else {
            mostrarToast('Conecte sua planilha GAS para disparar alertas no Telegram.', 'warn');
        }
        if (btn) {
            btn.innerHTML = '<i class="fa-solid fa-check text-emerald-400"></i> Relatório de Alertas Enviado ao Bot!';
        }
    } catch (e) {
        console.error(e);
    } finally {
        setTimeout(() => {
            if (btn) {
                btn.disabled = false;
                btn.innerHTML = '<i class="fa-brands fa-telegram text-[#D96234] text-sm"></i> Enviar Alertas para meu Telegram Agora';
            }
        }, 2500);
    }
}

async function dispararRelatorioSemanalWeb() {
    if (!estaEmModoNuvem()) {
        mostrarToast('Conecte sua planilha GAS para enviar o Relatório Semanal no Telegram.', 'warn');
        return;
    }
    mostrarToast('Gerando e enviando Relatório Semanal para o Telegram...', 'ok', 2200);
    await enviarPostServidor({
        origem: 'frontend',
        acao: 'disparar_relatorio_semanal'
    });
    mostrarToast('Relatório Semanal enviado para o seu Telegram!', 'ok');
}

    Object.assign(F, { gerarListaAlertasAtivos, atualizarCentralAlertasUI, abrirModalCentralAlertas, fecharModalCentralAlertas, dispararAlertasTelegramWeb, dispararRelatorioSemanalWeb });
})(window.FinOps = window.FinOps || {});
