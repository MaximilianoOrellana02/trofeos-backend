import crypto from "crypto";
import { Game, PlatinumGuide, Trophy, UserTrophy } from "../models";

export type Dificultad = "trivial" | "facil" | "media" | "dificil" | "muy_dificil";

export interface GuiaTrofeo {
    nombre: string;
    dificultad: Dificultad;
    consejo: string;
    busquedaYoutube: string;
}

export interface Guia {
    resumen: string;
    orden: GuiaTrofeo[];
}

/** Guía con el link de YouTube ya armado, lista para mandar al frontend. */
export interface GuiaConLinks extends Omit<Guia, "orden"> {
    orden: (GuiaTrofeo & { youtubeUrl: string })[];
}

/** Hash estable de los trofeos faltantes: si cambia, la guía caducó. */
function calcularHash(idsOrdenados: string[]): string {
    return crypto.createHash("sha1").update(idsOrdenados.join(",")).digest("hex");
}

/** Arma la URL de resultados de búsqueda de YouTube. Nunca un link roto ni inventado. */
function armarYoutubeUrl(busqueda: string): string {
    return `https://www.youtube.com/results?search_query=${encodeURIComponent(busqueda)}`;
}

export async function obtenerGuia(userId: string, gameId: string, force = false): Promise<GuiaConLinks> {
    const game = await Game.findByPk(gameId);
    if (!game) throw new Error("Juego no encontrado");

    const trofeos: any[] = await Trophy.findAll({
        where: { gameId },
        include: [
            { model: UserTrophy, as: "userTrophies", where: { userId }, required: false },
        ],
    });

    const faltantes = trofeos.filter((t) => !t.userTrophies?.[0]?.earned);

    // Si ya está todo obtenido, no hace falta guía ni llamar a la IA.
    if (faltantes.length === 0) {
        return { resumen: "¡Ya tenés el platino!", orden: [] };
    }

    const idsFaltantes = faltantes.map((t) => t.id).sort();
    const hash = calcularHash(idsFaltantes);

    // ¿Hay una guía guardada y los trofeos faltantes no cambiaron?
    const existente = await PlatinumGuide.findOne({ where: { userId, gameId } });
    if (!force && existente && existente.missingHash === hash) {
        const guia: Guia = JSON.parse(existente.content);
        return conLinks(guia);
    }

    const guia = await generarConIA(game.name, faltantes);

    await PlatinumGuide.upsert({
        userId,
        gameId,
        missingHash: hash,
        content: JSON.stringify(guia),
    });

    return conLinks(guia);
}

function conLinks(guia: Guia): GuiaConLinks {
    return {
        ...guia,
        orden: guia.orden.map((t) => ({
            ...t,
            youtubeUrl: armarYoutubeUrl(t.busquedaYoutube),
        })),
    };
}

async function generarConIA(nombreJuego: string, faltantes: any[]): Promise<Guia> {
    const lista = faltantes
        .map(
            (t) =>
                `- ${t.name} (${t.type}${t.isHidden ? ", oculto" : ""}): ${t.description ?? "sin descripción"
                } — rareza ${t.rarity ?? "?"}%`
        )
        .join("\n");

    const prompt = `Juego: ${nombreJuego}

Tengo estos trofeos pendientes:
${lista}

Ordená los trofeos del más fácil/rápido al más difícil, agrupando los que
convenga hacer juntos (misma zona, mismo run, etc). Para cada uno:
- Asigná una dificultad: trivial, facil, media, dificil o muy_dificil
- Escribí un consejo breve en español rioplatense, sin spoilers de la trama
  principal
- Sugerí una frase de búsqueda de YouTube para encontrar una guía en video

Respondé SOLO con JSON, sin texto antes ni después, con esta forma exacta:
{
  "resumen": "una frase con el plan general",
  "orden": [
    {
      "nombre": "nombre exacto del trofeo, igual al que te pasé",
      "dificultad": "trivial",
      "consejo": "consejo breve",
      "busquedaYoutube": "qué buscar en YouTube"
    }
  ]
}`;

    const response = await fetch(
        "https://generativelanguage.googleapis.com/v1beta/models/gemini-flash-latest:generateContent",
        {
            method: "POST",
            headers: {
                "Content-Type": "application/json",
                "x-goog-api-key": process.env.GEMINI_API_KEY!,
            },
            body: JSON.stringify({
                contents: [{ parts: [{ text: prompt }] }],
                generationConfig: {
                    // Fuerza que la respuesta sea JSON válido, sin que tengamos
                    // que limpiar ```json ni texto extra alrededor.
                    responseMimeType: "application/json",
                },
            }),
        }
    );

    if (!response.ok) {
        const detalle = await response.text().catch(() => "");
        throw new Error(`Error de la API de Gemini (${response.status}): ${detalle}`);
    }

    const data: any = await response.json();
    const texto = data.candidates?.[0]?.content?.parts?.[0]?.text ?? "{}";

    let guia: Guia;
    try {
        guia = JSON.parse(texto);
    } catch {
        throw new Error("La IA devolvió una respuesta que no se pudo interpretar");
    }

    const nombresValidos = new Set(faltantes.map((t) => t.name));
    guia.orden = guia.orden.filter((t) => nombresValidos.has(t.nombre));

    return guia;
}

