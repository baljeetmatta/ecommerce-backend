package expo.modules.sellerdownloads

import android.content.ContentValues
import android.os.Build
import android.os.Environment
import android.provider.MediaStore
import android.util.Base64
import expo.modules.kotlin.modules.Module
import expo.modules.kotlin.modules.ModuleDefinition
import java.io.IOException

class SellerDownloadsModule : Module() {
  override fun definition() = ModuleDefinition {
    Name("SellerDownloads")

    AsyncFunction("save") { filename: String, data: String, mimeType: String, base64: Boolean ->
      check(Build.VERSION.SDK_INT >= Build.VERSION_CODES.Q)
      val context = appContext.reactContext ?: throw IOException("Downloads are unavailable.")
      val bytes = if (base64) Base64.decode(data, Base64.DEFAULT) else data.toByteArray(Charsets.UTF_8)
      val resolver = context.contentResolver
      val values = ContentValues().apply {
        put(MediaStore.MediaColumns.DISPLAY_NAME, filename)
        put(MediaStore.MediaColumns.MIME_TYPE, mimeType)
        put(MediaStore.MediaColumns.RELATIVE_PATH, Environment.DIRECTORY_DOWNLOADS)
        put(MediaStore.MediaColumns.IS_PENDING, 1)
      }
      val uri = resolver.insert(MediaStore.Downloads.EXTERNAL_CONTENT_URI, values)
        ?: throw IOException("Could not create the download.")
      try {
        val stream = resolver.openOutputStream(uri) ?: throw IOException("Could not write the download.")
        stream.use { it.write(bytes) }
        val published = ContentValues().apply { put(MediaStore.MediaColumns.IS_PENDING, 0) }
        if (resolver.update(uri, published, null, null) != 1) {
          throw IOException("Could not publish the download.")
        }
      } catch (error: Exception) {
        runCatching { resolver.delete(uri, null, null) }
        throw error
      }
      Unit
    }
  }
}
