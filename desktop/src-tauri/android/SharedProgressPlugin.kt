package io.github.s2005.polskitrainer.shared

import android.app.Activity
import android.content.Intent
import android.net.Uri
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

    private fun failure(invoke: Invoke, code: String) {
        invoke.resolve(JSObject().apply { put("failure", code) })
    }

    private fun work(invoke: Invoke, code: String, task: () -> Unit) {
        worker.execute {
            try { task() } catch (_: Exception) { failure(invoke, code) }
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
            catch (_: Exception) { failure(invoke, "picker_unavailable") }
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
        if (result.resultCode != Activity.RESULT_OK || uri == null || uri.scheme != "content") {
            failure(invoke, "not_a_document")
            return
        }
        val flags = selection?.flags ?: 0
        if ((flags and Intent.FLAG_GRANT_READ_URI_PERMISSION) == 0) {
            failure(invoke, "read_grant_missing")
            return
        }
        if ((flags and Intent.FLAG_GRANT_WRITE_URI_PERMISSION) == 0) {
            failure(invoke, "write_grant_missing")
            return
        }
        work(invoke, "read_failed") {
            // Metadata is advisory: some providers grant access but omit
            // FLAG_SUPPORTS_WRITE. Do not reject that case before testing the grant.
            invoke.resolve(JSObject().apply { put("uri", uri.toString()); put("text", readText(uri)) })
        }
    }

    @Command
    fun persistGrant(invoke: Invoke) = work(invoke, "persist_failed") {
        val uri = Uri.parse(invoke.parseArgs(DocumentArgs::class.java).uri)
        resolver.takePersistableUriPermission(uri, GRANT)
        val grant = resolver.persistedUriPermissions.firstOrNull { it.uri == uri }
        if (grant?.isReadPermission != true || grant?.isWritePermission != true) {
            failure(invoke, "durable_write_missing")
        } else {
            invoke.resolve(JSObject())
        }
    }

    @Command
    fun releaseGrant(invoke: Invoke) = work(invoke, "release_failed") {
        val uri = Uri.parse(invoke.parseArgs(DocumentArgs::class.java).uri)
        resolver.releasePersistableUriPermission(uri, GRANT)
        invoke.resolve(JSObject())
    }

    @Command
    fun read(invoke: Invoke) = work(invoke, "read_failed") {
        val uri = Uri.parse(invoke.parseArgs(DocumentArgs::class.java).uri)
        invoke.resolve(JSObject().apply { put("text", readText(uri)) })
    }

    @Command
    fun writeChecked(invoke: Invoke) = work(invoke, "write_failed") {
        val args = invoke.parseArgs(DocumentArgs::class.java)
        val uri = Uri.parse(args.uri)
        val next = requireNotNull(args.next)
        val encoded = next.toByteArray(Charsets.UTF_8)
        require(encoded.size <= LIMIT)
        val before = try { readText(uri) } catch (_: Exception) {
            failure(invoke, "read_before_write_failed")
            return@work
        }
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
        val output = try { resolver.openOutputStream(uri, "wt") ?: error("No write stream") }
        catch (_: Exception) {
            failure(invoke, "open_for_write_failed")
            return@work
        }
        output.use { it.write(encoded); it.flush() }
        val status = try { if (readText(uri) == next) "saved" else "unverified" }
        catch (_: Exception) { "unverified" }
        invoke.resolve(JSObject().apply { put("status", status) })
    }
}
