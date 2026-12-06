const canvas = document.getElementById("canvasJuego");
const contexto = canvas.getContext("2d");
const imagenPescador = document.getElementById("pescador");
const elementoPuntos = document.getElementById("puntuacion");
const elementoTiempo = document.getElementById("timer");
const elementoMensaje = document.getElementById("mensaje");

// Crear pantalla de resultados
const pantallaResultados = document.createElement("div");
pantallaResultados.id = "overlay";
pantallaResultados.className = "hidden";

pantallaResultados.style.cssText = `
    position: fixed;
    inset: 0;
    z-index: 1000;
    display: flex;
    justify-content: center;
    align-items: center;
    background: rgba(0, 0, 0, 0.65);
    font-family: Arial, sans-serif;
`;

const contenidoResultados = document.createElement("div");

contenidoResultados.style.cssText = `
    width: min(90%, 420px);
    box-sizing: border-box;
`;

const tituloResultado = document.createElement("h2");
const textoResultado = document.createElement("p");
const botonReiniciar = document.createElement("button");
botonReiniciar.textContent = "Volver a jugar";

botonReiniciar.style.cssText = `
    border: 0;
    border-radius: 10px;
    padding: 12px 22px;
    cursor: pointer;
    font-size: 16px;
`;

contenidoResultados.append(
    tituloResultado,
    textoResultado,
    botonReiniciar
);

pantallaResultados.appendChild(contenidoResultados);
document.body.appendChild(pantallaResultados);

const estiloResultados = document.createElement("style");
estiloResultados.textContent = ".hidden { display: none !important; }";
document.head.appendChild(estiloResultados);

const anchoCanvas = canvas.width;
const altoCanvas = canvas.height;

const imagenesBasura = [];

for (let i = 1; i <= 6; i++) {
    const imagen = new Image();
    imagen.src = `imagenes/basura/${i}.png`;
    imagenesBasura.push(imagen);
}

const tamanosBasura = [65, 55, 55, 75, 75, 80];

let puntos, combo, contadorObjetos = 0;
let tiempoRestante = 20;

let estadoJuego = "swing";
let angulo = Math.PI / 2;
let longitudHilo = 200;

let basuraAtrapada = null;
let relojMovimiento = 0;
let tiempoAnterior = 0;

let identificadorAnimacion = null;
let listaBasura = [];
let textosPuntuacion = [];
let pausadoPorOrientacion = false;


const consultaOrientacion = window.matchMedia(
    "(max-width: 620px) and (orientation: portrait)"
);

function actualizarOrientacion() {
    const debePausar = consultaOrientacion.matches;
    if (debePausar === pausadoPorOrientacion) {
        return;
    }
    pausadoPorOrientacion = debePausar;
    if (pausadoPorOrientacion) {
        cancelAnimationFrame(identificadorAnimacion);
        identificadorAnimacion = null;
        tiempoAnterior = 0;
    } else {
        if (estadoJuego !== "finished") {
            tiempoAnterior = 0;
            if (identificadorAnimacion === null) {
                identificadorAnimacion =
                    requestAnimationFrame(animarJuego);
            }
        }
    }
}

if (consultaOrientacion.addEventListener) {
    consultaOrientacion.addEventListener(
        "change",
        actualizarOrientacion
    );
} else {
    consultaOrientacion.addListener(actualizarOrientacion);
}

window.addEventListener("orientationchange", actualizarOrientacion);
window.addEventListener("resize", actualizarOrientacion);

function obtenerPuntaCaña() {
    const posicionCanvas = canvas.getBoundingClientRect();
    const posicionPescador = imagenPescador.getBoundingClientRect();
    const escalaX = anchoCanvas / posicionCanvas.width;
    const escalaY = altoCanvas / posicionCanvas.height;
    const puntaX = 1946;
    const puntaY = 144;
    const anchoOriginal = 2000;
    const altoOriginal = 1212;
    const x = (
        posicionPescador.left - posicionCanvas.left +
        puntaX / anchoOriginal * posicionPescador.width
    ) * escalaX;
    const y = (
        posicionPescador.top - posicionCanvas.top +
        puntaY / altoOriginal * posicionPescador.height
    ) * escalaY;
    return {
        x: x,
        y: y
    };
}

function crearBasura() {
    const tipo = Math.floor(Math.random() * 6);
    const x = 180 + Math.random() * 1280;
    const y = 500 + Math.random() * 310;
    const movimiento = Math.random() * Math.PI * 2;
    let radio = 26;

    if (tipo === 2 || tipo === 3) {
        radio = 31;
    }

    return {
        tipo: tipo,
        x: x,
        y: y,
        movimiento: movimiento,
        radio: radio
    };
}

function crearBasuraInicial() {
    listaBasura = [];
    for (let i = 0; i <= 6; i++) {
        const objeto = crearBasura();
        listaBasura.push(objeto);
    }
}

function dibujarBasura(objeto, x, y) {
    const imagen = imagenesBasura[objeto.tipo];
    if (!imagen || !imagen.complete || !imagen.naturalWidth) {
        return;
    }

    if (x === undefined) {
        x = objeto.x;
    }

    if (y === undefined) {
        y = objeto.y + Math.sin(objeto.movimiento) * 5;
    }

    contexto.save();
    contexto.translate(x, y);

    const rotacion = Math.sin(objeto.movimiento) * 0.035;

    contexto.rotate(rotacion);

    const tamaño = tamanosBasura[objeto.tipo] || 65;

    contexto.shadowColor = "#173d4a88";
    contexto.shadowBlur = 7;
    contexto.shadowOffsetY = 4;

    contexto.drawImage(
        imagen,
        -tamaño / 2,
        -tamaño / 2,
        tamaño,
        tamaño
    );
    contexto.restore();
}

function dibujarAnzuelo(x, y) {
    contexto.save();
    contexto.translate(x, y);

    contexto.strokeStyle = "#343f43";
    contexto.lineWidth = 5;
    contexto.lineCap = "round";

    contexto.beginPath();

    contexto.moveTo(0, -13);
    contexto.lineTo(0, 7);

    contexto.quadraticCurveTo(0, 23, 13, 18);
    contexto.quadraticCurveTo(22, 14, 14, 6);

    contexto.stroke();
    contexto.restore();
}

function dibujarTextosPuntuacion() {

    for (const texto of textosPuntuacion) {

        contexto.save();

        contexto.globalAlpha = texto.opacidad;
        contexto.textAlign = "center";
        contexto.textBaseline = "middle";
        contexto.lineJoin = "round";

        contexto.font = "800 36px Nunito, sans-serif";
        contexto.lineWidth = 5;
        contexto.strokeStyle = "#34464b";
        contexto.strokeText(texto.combo, texto.x, texto.y);

        contexto.fillStyle = "#ffe58a";
        contexto.fillText(texto.combo, texto.x, texto.y);

        contexto.font = "700 27px Nunito, sans-serif";
        contexto.strokeStyle = "#34464b";
        contexto.strokeText(texto.puntos, texto.x, texto.y + 35);

        contexto.fillStyle = "#ffffff";
        contexto.fillText(texto.puntos, texto.x, texto.y + 35);

        contexto.restore();
    }
}

function obtenerPosicionAnzuelo() {
    const punta = obtenerPuntaCaña();
    let longitud = longitudHilo;

    if (estadoJuego === "swing") {
        longitud = 200;
    }

    const x = punta.x + Math.cos(angulo) * longitud;
    const y = punta.y + Math.sin(angulo) * longitud;

    return {
        x: x,
        y: y,
        origenX: punta.x,
        origenY: punta.y
    };
}


function obtenerLimiteHilo() {
    const punta = obtenerPuntaCaña();

    const direccionX = Math.cos(angulo);
    const direccionY = Math.sin(angulo);
    const distancias = [];

    if (direccionX > 0) {
        const distancia = (anchoCanvas - punta.x) / direccionX;
        distancias.push(distancia);
    }

    if (direccionX < 0) {
        const distancia = -punta.x / direccionX;
        distancias.push(distancia);
    }

    if (direccionY > 0) {
        const distancia = (altoCanvas - punta.y) / direccionY;
        distancias.push(distancia);
    }

    if (direccionY < 0) {
        const distancia = -punta.y / direccionY;
        distancias.push(distancia);
    }

    let distanciaMenor = distancias[0];

    for (let i = 1; i < distancias.length; i++) {
        if (distancias[i] < distanciaMenor) {
            distanciaMenor = distancias[i];
        }
    }

    return distanciaMenor;
}

function comprobarBasura(posicion) {
    for (let i = 0; i < listaBasura.length; i++) {
        const objeto = listaBasura[i];

        const diferenciaX = posicion.x - objeto.x;
        const diferenciaY = posicion.y - objeto.y;

        const distancia = Math.sqrt(
            diferenciaX * diferenciaX +
            diferenciaY * diferenciaY
        );

        if (distancia < objeto.radio + 15) {
            return i;
        }
    }
    return -1;
}

function dibujarEscena() {
    contexto.clearRect(0, 0, anchoCanvas, altoCanvas);

    for (let i = 0; i < listaBasura.length; i++) {
        dibujarBasura(listaBasura[i]);
    }

    if (estadoJuego === "swing") {
        const movimiento = Math.sin(
            relojMovimiento * 0.0013
        ) * 1.2;
        angulo = Math.PI / 2 + movimiento;
    }

    const posicion = obtenerPosicionAnzuelo();

    contexto.strokeStyle = "#34464b";
    contexto.lineWidth = 2;

    contexto.beginPath();

    contexto.moveTo(posicion.origenX, posicion.origenY);
    contexto.lineTo(posicion.x, posicion.y);

    contexto.stroke();

    dibujarAnzuelo(posicion.x, posicion.y);

    if (basuraAtrapada !== null) {
        dibujarBasura(
            basuraAtrapada,
            posicion.x,
            posicion.y - 29
        );
    }
    dibujarTextosPuntuacion();
}

function terminarPartida() {
    estadoJuego = "finished";

    tituloResultado.textContent = "¡Se acabó el tiempo!";

    const objetosRecolectados = contadorObjetos;

    textoResultado.textContent =
        `Conseguiste ${puntos} puntos y recolectaste ${objetosRecolectados} objetos.`;

    pantallaResultados.classList.remove("hidden");

    elementoMensaje.textContent = "";

    cancelAnimationFrame(identificadorAnimacion);

    identificadorAnimacion = null;
}

function actualizarJuego(tiempoTranscurrido) {
    if (estadoJuego === "finished") {
        return;
    }

    tiempoRestante = tiempoRestante - tiempoTranscurrido / 1000;

    if (tiempoRestante <= 0) {
        tiempoRestante = 0;
        elementoTiempo.textContent = 0;

        terminarPartida();

        return;
    }

    elementoTiempo.textContent = Math.ceil(tiempoRestante);

    if (estadoJuego === "swing") {
        relojMovimiento += tiempoTranscurrido;
    }

    for (let i = 0; i < listaBasura.length; i++) {
        listaBasura[i].movimiento += tiempoTranscurrido * 0.0012;
    }

    // Animar textos de puntuación
    for (let i = textosPuntuacion.length - 1; i >= 0; i--) {
        const texto = textosPuntuacion[i];

        texto.y -= tiempoTranscurrido * 0.035;

        texto.tiempo += tiempoTranscurrido;

        texto.opacidad = Math.max(0, 1 - texto.tiempo / 1000);

        if (texto.tiempo >= 1000) {
            textosPuntuacion.splice(i, 1);
        }
    }

    if (estadoJuego === "extend") {
        let limiteHilo = obtenerLimiteHilo() - 2;

        if (limiteHilo < 200) {
            limiteHilo = 200;
        }

        longitudHilo += tiempoTranscurrido * 0.55;

        if (longitudHilo > limiteHilo) {
            longitudHilo = limiteHilo;
        }

        const posicion = obtenerPosicionAnzuelo();

        const indiceBasura = comprobarBasura(posicion);

        if (indiceBasura !== -1) {
            basuraAtrapada = listaBasura[indiceBasura];
            contadorObjetos++;

            const posicionBasuraX = basuraAtrapada.x;
            const posicionBasuraY = basuraAtrapada.y + Math.sin(basuraAtrapada.movimiento) * 5;

            listaBasura.splice(indiceBasura, 1);

            combo++;

            let multiplicador = 1;

            if (combo >= 4) {
                multiplicador = 4;
            } else if (combo === 3) {
                multiplicador = 3;
            } else if (combo === 2) {
                multiplicador = 2;
            }

            const puntosGanados = 100 * multiplicador;

            puntos += puntosGanados;

            elementoPuntos.textContent = puntos;

            textosPuntuacion.push({
                x: posicionBasuraX,
                y: posicionBasuraY,

                combo: "¡COMBO x" + multiplicador + "!",
                puntos: "+" + puntosGanados + " puntos",

                tiempo: 0,
                opacidad: 1
            });

            tiempoRestante += 4;

            elementoTiempo.textContent = Math.ceil(tiempoRestante);

            const nuevaBasura = crearBasura();

            listaBasura.push(nuevaBasura);

            estadoJuego = "return";

            elementoMensaje.textContent = "¡Basura atrapada!";

        } else if (longitudHilo >= limiteHilo) {
            estadoJuego = "return";

            if (combo > 0) {
                combo = 0;
                elementoMensaje.textContent = "¡Combo perdido!";

            } else {
                elementoMensaje.textContent = "...";
            }
        }
    }

    /* REGRESAR HILO */
    else if (estadoJuego === "return") {
        longitudHilo -= tiempoTranscurrido * 0.62;

        if (longitudHilo <= 200) {
            longitudHilo = 200;

            estadoJuego = "swing";

            basuraAtrapada = null;

            elementoMensaje.textContent =
                "Haz clic para detener la caña";
        }
    }
}

function animarJuego(marcaTiempo) {
    if (pausadoPorOrientacion) {
        identificadorAnimacion = null;
        return;
    }

    if (tiempoAnterior === 0) {
        tiempoAnterior = marcaTiempo;
    }

    let tiempoTranscurrido = marcaTiempo - tiempoAnterior;

    if (tiempoTranscurrido > 40) {
        tiempoTranscurrido = 40;
    }

    tiempoAnterior = marcaTiempo;

    actualizarJuego(tiempoTranscurrido);
    dibujarEscena();

    if (estadoJuego !== "finished" && !pausadoPorOrientacion) {
        identificadorAnimacion = requestAnimationFrame(animarJuego);
    } else {
        identificadorAnimacion = null;
    }
}

function lanzarAnzuelo() {
    if (estadoJuego !== "swing" || pausadoPorOrientacion) {
        return;
    }

    estadoJuego = "extend";

    longitudHilo = 200;

    basuraAtrapada = null;

    elementoMensaje.textContent = "...";
}

canvas.addEventListener("pointerdown", function(evento) {
    evento.preventDefault();
    lanzarAnzuelo();
});

function iniciarJuego() {
    cancelAnimationFrame(identificadorAnimacion);

    identificadorAnimacion = null;

    puntos = 0;
    combo = 0;
    contadorObjetos = 0;
    textosPuntuacion = [];
    tiempoRestante = 20;

    estadoJuego = "swing";

    angulo = Math.PI / 2;
    longitudHilo = 200;

    basuraAtrapada = null;

    relojMovimiento = 0;
    tiempoAnterior = 0;

    elementoPuntos.textContent = puntos;
    elementoTiempo.textContent = tiempoRestante;

    elementoMensaje.textContent =
        "Haz clic para detener la caña";

    pantallaResultados.classList.add("hidden");

    crearBasuraInicial();

    actualizarOrientacion();

    if (!pausadoPorOrientacion) {
        identificadorAnimacion =
            requestAnimationFrame(animarJuego);
    }

    dibujarEscena();
}

botonReiniciar.addEventListener("click", iniciarJuego);

if (imagenPescador.complete && imagenPescador.naturalWidth > 0) {
    iniciarJuego();
} else {
    imagenPescador.addEventListener("load", iniciarJuego, {
        once: true
    });
}