// App Logic
// Assumes MODELO is loaded globally from data.js
// Assumes GSAP is loaded globally

// Google Sheets API Configuration
const API_URL = 'https://script.google.com/macros/s/AKfycbwBmyZcHea1001bZ7pmjpLn5ohl6gPkDkDNvBCyQxfG-fvIwAeQYUfPLLrnvU6QxDRRtQ/exec';

const App = {
    state: {
        dim: '',
        nivel: 1,
        pregunta: 0,
        opcion: null,
        nombre: '',
        email: ''
    },

    init: function () {
        console.log('App Initialized');

        // Expert Review: Health Check
        if (typeof MODELO === 'undefined') {
            console.error("FATAL: MODELO not loaded from data.js");
            alert("Error crítico: No se pudieron cargar los datos. Por favor recargue la página (Ctrl+F5).");
            return;
        }

        // Bind main buttons
        const btnIniciar = document.getElementById('btn-iniciar');
        if (btnIniciar) btnIniciar.addEventListener('click', () => this.iniciar());

        const btnSiguiente = document.getElementById('btn-siguiente');
        if (btnSiguiente) btnSiguiente.addEventListener('click', () => this.siguiente());

        const btnReiniciar = document.getElementById('btn-reiniciar');
        if (btnReiniciar) btnReiniciar.addEventListener('click', () => location.reload());
    },

    iniciar: async function () {
        const nombre = document.getElementById('nombre').value.trim();
        const email = document.getElementById('email').value.trim();
        const dim = document.getElementById('rol').value;

        if (!nombre || !email || !dim) {
            this.showToast('Por favor complete todos los campos', 'error');
            return;
        }
        if (!email.includes('@integratel.com.pe')) {
            this.showToast('Use su correo corporativo @integratel.com.pe', 'warning');
            return;
        }

        // Verificar duplicados en Google Sheets
        const btnIniciar = document.getElementById('btn-iniciar');
        btnIniciar.disabled = true;
        btnIniciar.textContent = 'Verificando...';

        try {
            const checkUrl = `${API_URL}?email=${encodeURIComponent(email)}&rol=${encodeURIComponent(dim)}`;
            const response = await fetch(checkUrl);
            const data = await response.json();

            if (data.existe) {
                this.showToast(`Ya completaste esta evaluación para el rol "${dim}". Tu resultado fue: ${data.resultado}`, 'warning');
                btnIniciar.disabled = false;
                btnIniciar.textContent = 'Despegar';
                return;
            }
        } catch (error) {
            console.warn('No se pudo verificar duplicados, continuando...', error);
        }

        btnIniciar.disabled = false;
        btnIniciar.textContent = 'Despegar';

        // Guardar datos del participante
        this.state.nombre = nombre;
        this.state.email = email;
        this.state.dim = dim;
        this.state.nivel = 1;
        this.state.pregunta = 0;

        // Animate transition
        gsap.to('#inicio-screen', {
            duration: 0.5,
            opacity: 0,
            y: -50,
            onComplete: () => {
                document.getElementById('inicio-screen').classList.add('hidden');
                const evalScreen = document.getElementById('evaluacion-screen');
                evalScreen.classList.remove('hidden');
                gsap.fromTo(evalScreen, { opacity: 0, y: 50 }, { duration: 0.5, opacity: 1, y: 0 });
                this.updateTower();
                this.cargarPregunta();
            }
        });
    },

    cargarPregunta: function () {
        this.isProcessing = false; // Reset processing flag

        // Explicitly order levels to ensure safety
        const levelKeys = ["Awareness (1)", "Active (2)", "Operational (3)", "Systemic (4)", "Transformational (5)"];
        const niveles = levelKeys.map(key => MODELO.dimensiones[this.state.dim].preguntas_por_nivel[key]);

        const p = niveles[this.state.nivel - 1][this.state.pregunta];

        // Update Text
        document.getElementById('info-dimension').textContent = this.state.dim;
        document.getElementById('info-pregunta').textContent = `NIVEL ${this.state.nivel} | PREGUNTA ${this.state.pregunta + 1} de 5`;

        const textoPregunta = document.getElementById('texto-pregunta');
        textoPregunta.textContent = p.pregunta;

        // Animate Text
        gsap.from(textoPregunta, { duration: 0.5, opacity: 0, x: -20 });

        // Render Options
        const cont = document.getElementById('opciones');
        cont.innerHTML = '';

        console.log(`Rendering ${p.opciones.length} options for question: ${p.pregunta}`); // DEBUG

        p.opciones.forEach((txt, i) => {
            const div = document.createElement('div');
            div.className = 'opcion';
            div.addEventListener('click', () => this.seleccionar(i));
            div.innerHTML = `<div class="opcion-numero">${i + 1}</div><div class="opcion-texto">${txt}</div>`;
            cont.appendChild(div);

            // Stagger animation
            gsap.fromTo(div,
                { opacity: 0, y: 20 },
                {
                    duration: 0.4,
                    opacity: 1,
                    y: 0,
                    delay: i * 0.1,
                    clearProps: "all" // CRITICAL: Removes inline styles after animation
                }
            );
        });

        this.state.opcion = null;
    },

    seleccionar: function (i) {
        if (this.isProcessing) return; // Prevent selection while processing
        const opciones = document.querySelectorAll('.opcion');
        opciones.forEach(o => o.classList.remove('seleccionada'));
        opciones[i].classList.add('seleccionada');
        this.state.opcion = i;

        // Pulse animation on selection
        gsap.to(opciones[i], { scale: 1.02, duration: 0.1, yoyo: true, repeat: 1 });
    },

    siguiente: function () {
        if (this.isProcessing) return; // Prevent double clicks

        if (this.state.opcion === null) {
            this.showToast('Seleccione una opción para continuar', 'warning');
            return;
        }

        this.isProcessing = true; // Lock interface

        // Explicitly order levels
        const levelKeys = ["Awareness (1)", "Active (2)", "Operational (3)", "Systemic (4)", "Transformational (5)"];
        const niveles = levelKeys.map(key => MODELO.dimensiones[this.state.dim].preguntas_por_nivel[key]);

        const p = niveles[this.state.nivel - 1][this.state.pregunta];
        const esCorrecta = this.state.opcion === p.respuesta_correcta;

        if (!esCorrecta) {
            this.finalizar(this.state.nivel - 1);
            return;
        }

        // Correct answer animation
        this.celebrateSuccess();

        this.state.pregunta++;
        if (this.state.pregunta >= 5) {
            this.state.nivel++;
            this.state.pregunta = 0;
            if (this.state.nivel > 5) {
                this.finalizar(5);
                return;
            }
            this.updateTower();
        }

        // Delay slightly to show success state
        setTimeout(() => this.cargarPregunta(), 500);
    },

    updateTower: function () {
        for (let i = 1; i <= 5; i++) {
            const block = document.getElementById('n' + i);
            block.className = 'nivel-block'; // Reset

            if (i < this.state.nivel) {
                block.classList.add('completado');
                block.innerHTML = '✓';
            } else if (i === this.state.nivel) {
                block.classList.add('activo');
                block.innerHTML = i;
                gsap.from(block, { scale: 1.5, duration: 0.5, ease: "elastic.out(1, 0.3)" });
            } else {
                block.innerHTML = i;
            }
        }
    },

    finalizar: async function (nivelAlcanzado) {
        const nivelesDesc = {
            0: { nom: 'SIN NIVEL', desc: 'No alcanzó el nivel Awareness. Se recomienda capacitación básica en IA.' },
            1: { nom: 'AWARENESS', desc: 'Tiene conciencia básica. Siguiente paso: experimentar con POCs.' },
            2: { nom: 'ACTIVE', desc: 'Está experimentando activamente. Siguiente paso: pasar POCs a producción.' },
            3: { nom: 'OPERATIONAL', desc: 'Tiene procesos formalizados en producción. Siguiente paso: integración sistemática.' },
            4: { nom: 'SYSTEMIC', desc: 'Integración sistemática lograda. Siguiente paso: liderar con innovación.' },
            5: { nom: 'TRANSFORMATIONAL', desc: '¡Excelente! Es referente en innovación y liderazgo en IA.' }
        };

        const resultado = nivelesDesc[nivelAlcanzado];

        // Guardar resultado en Google Sheets
        try {
            await fetch(API_URL, {
                method: 'POST',
                mode: 'no-cors',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({
                    nombre: this.state.nombre,
                    email: this.state.email,
                    rol: this.state.dim,
                    nivelAlcanzado: nivelAlcanzado,
                    resultado: resultado.nom
                })
            });
            console.log('Resultado guardado en Google Sheets');
        } catch (error) {
            console.warn('No se pudo guardar el resultado:', error);
        }

        gsap.to('#evaluacion-screen', {
            duration: 0.5,
            opacity: 0,
            onComplete: () => {
                document.getElementById('evaluacion-screen').classList.add('hidden');
                const resScreen = document.getElementById('resultado-screen');
                resScreen.classList.remove('hidden');

                document.getElementById('res-nivel').textContent = nivelAlcanzado === 0 ? resultado.nom : `NIVEL ${nivelAlcanzado}: ${resultado.nom}`;
                document.getElementById('res-nombre').textContent = this.state.nombre;
                document.getElementById('res-desc').textContent = resultado.desc;

                gsap.fromTo(resScreen, { scale: 0.8, opacity: 0 }, { scale: 1, opacity: 1, duration: 0.8, ease: "back.out(1.7)" });
            }
        });
    },

    showToast: function (msg, type) {
        // Simple alert for now, could be a custom toast
        alert(msg);
    },

    celebrateSuccess: function () {
        const container = document.querySelector('.container');

        // Flash effect
        gsap.to(container, { boxShadow: "0 0 50px var(--color-success)", duration: 0.2, yoyo: true, repeat: 1 });

        // Particle Explosion
        this.createExplosion();
    },

    createExplosion: function () {
        const count = 50;
        const body = document.body;

        for (let i = 0; i < count; i++) {
            const p = document.createElement('div');
            p.style.position = 'fixed';
            p.style.left = '50%';
            p.style.top = '50%';
            p.style.width = '10px';
            p.style.height = '10px';
            p.style.backgroundColor = Math.random() > 0.5 ? 'var(--color-success)' : 'var(--color-neon)';
            p.style.borderRadius = '50%';
            p.style.pointerEvents = 'none';
            p.style.zIndex = '1000';
            body.appendChild(p);

            const angle = Math.random() * Math.PI * 2;
            const velocity = 100 + Math.random() * 200;
            const x = Math.cos(angle) * velocity;
            const y = Math.sin(angle) * velocity;

            gsap.to(p, {
                x: x,
                y: y,
                opacity: 0,
                duration: 1 + Math.random(),
                ease: "power2.out",
                onComplete: () => p.remove()
            });
        }
    }
};

document.addEventListener('DOMContentLoaded', () => {
    App.init();
});
