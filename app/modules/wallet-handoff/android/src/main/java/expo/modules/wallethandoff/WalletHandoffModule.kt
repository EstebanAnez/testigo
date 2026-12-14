package expo.modules.wallethandoff

import android.content.Intent
import androidx.core.content.ContextCompat
import expo.modules.kotlin.modules.Module
import expo.modules.kotlin.modules.ModuleDefinition

/**
 * While a wallet app is in front, Android may freeze Testigo as a cached app and destroy its
 * sockets, which ends the Mobile Wallet Adapter session ("Connection lost"). A short foreground
 * service for the length of the handoff keeps the process out of the cached state.
 */
class WalletHandoffModule : Module() {
  override fun definition() = ModuleDefinition {
    Name("WalletHandoff")

    AsyncFunction("start") { title: String ->
      val context = appContext.reactContext ?: return@AsyncFunction false
      val intent = Intent(context, WalletHandoffService::class.java).putExtra(WalletHandoffService.EXTRA_TITLE, title)
      try {
        ContextCompat.startForegroundService(context, intent)
        true
      } catch (error: Exception) {
        // Not allowed right now (for example the app is already in the background). The wallet call
        // still runs; it just has no protection against the freezer.
        false
      }
    }

    AsyncFunction("stop") {
      val context = appContext.reactContext
      context?.stopService(Intent(context, WalletHandoffService::class.java)) ?: false
    }
  }
}
