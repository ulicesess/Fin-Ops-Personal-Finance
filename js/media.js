(function (F) {
    'use strict';
    const { state, mostrarToast } = F;

// ============================================================================
// A.R.G.O.S. FIN-OPS — CAPTURA MULTIMODAL (VOZ COMPATÍVEL iOS + FOTO + PDF)
// ============================================================================


function detectarMimeAudioSuportado() {
    if (typeof MediaRecorder === 'undefined' || typeof MediaRecorder.isTypeSupported !== 'function') {
        return '';
    }
    // Safari no iPhone suporta audio/mp4; Chrome/Android suporta audio/webm
    const candidatos = [
        'audio/mp4',
        'audio/webm;codecs=opus',
        'audio/webm',
        'audio/ogg;codecs=opus'
    ];
    for (const mime of candidatos) {
        if (MediaRecorder.isTypeSupported(mime)) return mime;
    }
    return '';
}

async function alternarGravacaoVoz() {
    const btn = document.getElementById('btnGravarVoz');
    const icon = document.getElementById('iconeMicrofone');
    const statusTexto = document.getElementById('textoStatusAudio');
    const tempoTexto = document.getElementById('tempoAudio');
    const badgePronto = document.getElementById('badgeAudioPronto');

    if (!state.media.gravandoAudio) {
        if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) {
            mostrarToast('Gravação de áudio requer HTTPS ou navegador compatível.', 'warn');
            return;
        }

        try {
            const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
            const mimeEscolhido = detectarMimeAudioSuportado();
            const opcoes = mimeEscolhido ? { mimeType: mimeEscolhido } : undefined;

            state.media.mediaRecorder = opcoes ? new MediaRecorder(stream, opcoes) : new MediaRecorder(stream);
            state.media.audioChunks = [];

            state.media.mediaRecorder.ondataavailable = (e) => {
                if (e.data && e.data.size > 0) state.media.audioChunks.push(e.data);
            };

            state.media.mediaRecorder.onstop = () => {
                const mimeFinal = (state.media.mediaRecorder.mimeType || mimeEscolhido || 'audio/mp4').split(';')[0];
                state.media.audioGravadoMime = mimeFinal;
                const audioBlob = new Blob(state.media.audioChunks, { type: mimeFinal });
                const reader = new FileReader();
                reader.onloadend = () => {
                    state.media.audioGravadoBase64 = String(reader.result || '').split(',')[1] || null;
                    if (badgePronto && state.media.audioGravadoBase64) {
                        badgePronto.classList.remove('hidden');
                    }
                };
                reader.readAsDataURL(audioBlob);
            };

            state.media.mediaRecorder.start();
            state.media.gravandoAudio = true;
            if (btn) btn.classList.add('animate-pulse', 'bg-red-600');
            if (icon) icon.className = 'fa-solid fa-stop text-sm';
            if (statusTexto) statusTexto.innerText = 'Gravando... (toque para parar)';

            let seg = 0;
            clearInterval(state.media.audioTimerInterval);
            state.media.audioTimerInterval = setInterval(() => {
                seg++;
                if (tempoTexto) tempoTexto.innerText = 'Gravando: 00:' + String(seg).padStart(2, '0');
            }, 1000);
        } catch (err) {
            console.error('[FinOps Media] Erro ao gravar voz:', err);
            mostrarToast('Permissão de microfone negada ou indisponível neste dispositivo.', 'err');
        }
    } else {
        pararGravacaoSeAtiva(true);
    }
}

function pararGravacaoSeAtiva(atualizarUI = false) {
    const btn = document.getElementById('btnGravarVoz');
    const icon = document.getElementById('iconeMicrofone');
    const statusTexto = document.getElementById('textoStatusAudio');
    const tempoTexto = document.getElementById('tempoAudio');

    if (state.media.mediaRecorder && state.media.mediaRecorder.state !== 'inactive') {
        state.media.mediaRecorder.stop();
        state.media.mediaRecorder.stream.getTracks().forEach(t => t.stop());
    }
    clearInterval(state.media.audioTimerInterval);
    state.media.gravandoAudio = false;

    if (btn) btn.classList.remove('animate-pulse', 'bg-red-600');
    if (icon) icon.className = 'fa-solid fa-microphone text-sm';
    if (atualizarUI) {
        if (statusTexto) statusTexto.innerText = 'Áudio Gravado!';
        if (tempoTexto) tempoTexto.innerText = 'Pronto para enviar com IA';
    } else {
        if (statusTexto) statusTexto.innerText = 'Gravar Áudio';
        if (tempoTexto) tempoTexto.innerText = 'Toque para falar sua despesa';
    }
}

function handleModalFile(event) {
    const file = event?.target?.files?.[0];
    const indicator = document.getElementById('modalFileIndicator');
    if (!file) return;

    state.media.modalFileMime = file.type || (file.name.toLowerCase().endsWith('.pdf') ? 'application/pdf' : 'image/jpeg');
    const reader = new FileReader();
    reader.onloadend = () => {
        state.media.modalFileBase64 = String(reader.result || '').split(',')[1] || null;
        if (indicator) {
            indicator.innerText = (file.name.toLowerCase().endsWith('.pdf') ? '📄 PDF Fatura: ' : '📸 Foto: ') + file.name;
            indicator.classList.remove('hidden');
        }
    };
    reader.readAsDataURL(file);
}

    Object.assign(F, { alternarGravacaoVoz, pararGravacaoSeAtiva, handleModalFile });
})(window.FinOps = window.FinOps || {});
