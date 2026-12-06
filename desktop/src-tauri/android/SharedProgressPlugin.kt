package io.github.s2005.polskitrainer.shared

import android.app.Activity
import android.content.Intent
import android.net.Uri
import android.provider.DocumentsContract.Document
import androidx.activity.result.ActivityResult
import app.tauri.annotation.ActivityCallback
import app.tauri.annotation.Command
import app.tauri.annotation.InvokeArg
import app.tauri.annotation.TauriPlugin
import app.tauri.plugin.Invoke
import app.tauri.plugin.JSObject
import app.tauri.plugin.Plugin
import java.io.ByteArrayOutputStream
import java.util.concurrent.Executors

@InvokeArg
class DocumentArgs {
    lateinit var uri: String
    var expected: String? = null
    var next: String? = null
}

private val GRANT = Intent.FLAG_GRANT_READ_URI_PERMISSION or Intent.FLAG_GRANT_WRITE_URI_PERMISSION
private const val LIMIT = 2 * 1024 * 1024

@TauriPlugin
class SharedProgressPlugin(private val activity: Activity) : Plugin(activity) {
    private val worker = Executors.newSingleThreadExecutor()
    private val resolver get() = activity.contentResolver

    private fun work(invoke: Invoke, task: () -> Unit) {
        worker.execute {
            try { task() } catch (_: Exception) { invoke.reject("provider_unavailable") }
        }
    }

    private fun readText(uri: Uri): String {
        val output = ByteArrayOutputStream()
        val input = resolver.openInputStream(uri) ?: error("No input stream")
        input.use {
            val chunk = ByteArray(8192)
            while (true) {
                val n = it.read(chunk)
                if (n < 0) break
                require(output.size() + n <= LIMIT)
                output.write(chunk, 0, n)
            }
        }
        val bytes = output.toByteArray()
        val decoded = bytes.toString(Charsets.UTF_8)
        require(decoded.toByteArray(Charsets.UTF_8).contentEquals(bytes))
        return decoded
    }

    @Command
    fun choose(invoke: Invoke) {
        val intent = Intent(Intent.ACTION_OPEN_DOCUMENT).apply {
            addCategory(Intent.CATEGORY_OPENABLE)
            type = "*/*"
            addFlags(GRANT or Intent.FLAG_GRANT_PERSISTABLE_URI_PERMISSION)
        }
        activity.runOnUiThread {
            try { startActivityForResult(invoke, intent, "chosen") }
            catch (_: Exception) { invoke.reject("picker_unavailable") }
        }
    }

    @ActivityCallback
    fun chosen(invoke: Invoke, result: ActivityResult) {
        if (result.resultCode == Activity.RESULT_CANCELED) {
            invoke.resolve(JSObject())
            return
        }
        val selection = result.data
        val uri = selection?.data
        if (result.resultCode != Activity.RESULT_OK || uri == null ||
            uri.scheme != "content" || ((selection?.flags ?: 0) and GRANT) != GRANT
        ) {
            invoke.reject("not_writable")
            return
        }
        work(invoke) {
            val writable = resolver.query(uri, arrayOf(Document.COLUMN_FLAGS), null, null, null)
                ?.use { it.moveToFirst() && (it.getInt(0) and Document.FLAG_SUPPORTS_WRITE) != 0 } ?: false
            if (!writable) { invoke.reject("not_writable"); return@work }
            invoke.resolve(JSObject().apply { put("uri", uri.toString()); put("text", readText(uri)) })
        }
    }

    @Command
    fun persistGrant(invoke: Invoke) = work(invoke) {
        val uri = Uri.parse(invoke.parseArgs(DocumentArgs::class.java).uri)
        resolver.takePersistableUriPermission(uri, GRANT)
        invoke.resolve(JSObject())
    }

    @Command
    fun releaseGrant(invoke: Invoke) = work(invoke) {
        val uri = Uri.parse(invoke.parseArgs(DocumentArgs::class.java).uri)
        resolver.releasePersistableUriPermission(uri, GRANT)
        invoke.resolve(JSObject())
    }

    @Command
    fun read(invoke: Invoke) = work(invoke) {
        val uri = Uri.parse(invoke.parseArgs(DocumentArgs::class.java).uri)
        invoke.resolve(JSObject().apply { put("text", readText(uri)) })
    }

    @Command
    fun writeChecked(invoke: Invoke) = work(invoke) {
        val args = invoke.parseArgs(DocumentArgs::class.java)
        val uri = Uri.parse(args.uri)
        val next = requireNotNull(args.next)
        val encoded = next.toByteArray(Charsets.UTF_8)
        require(encoded.size <= LIMIT)
        val before = readText(uri)
        if (before == next) {
            invoke.resolve(JSObject().apply { put("status", "saved") })
            return@work
        }
        if (before != args.expected) {
            invoke.resolve(JSObject().apply { put("status", "changed") })
            return@work
        }
        // Never create a copy or export a new document. This writes the exact
        // URI the user granted. A generic cloud provider cannot promise an
        // atomic replace; Rust retains the local copy until read-back agrees.
        val output = resolver.openOutputStream(uri, "wt") ?: error("No write stream")
        output.use { it.write(encoded); it.flush() }
        val status = if (readText(uri) == next) "saved" else "unverified"
        invoke.resolve(JSObject().apply { put("status", status) })
    }
}
