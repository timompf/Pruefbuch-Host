package de.servicebuch

import android.content.Context
import com.chaquo.python.Python
import com.chaquo.python.android.AndroidPlatform
import java.io.File

/** Startet den eingebetteten Geräte-Dienst (einmal je Prozess): liefert die Oberfläche lokal aus und reicht /api/ an den Servicebuch-Server weiter. */
object PythonHost {
    @Volatile private var port = 0
    private val lock = Any()

    fun init(ctx: Context) {
        if (!Python.isStarted()) Python.start(AndroidPlatform(ctx.applicationContext))
    }

    /** Lokaler Port des Dienstes (fest, damit der Speicher der Oberfläche erhalten bleibt); 0 = der Dienst ließ sich nicht starten. */
    fun port(ctx: Context): Int = synchronized(lock) {
        if (port == 0) {
            init(ctx)
            val dir = File(ctx.applicationContext.filesDir, "data").absolutePath
            port = Python.getInstance().getModule("android_main").callAttr("start", dir).toInt()
        }
        port
    }
}
