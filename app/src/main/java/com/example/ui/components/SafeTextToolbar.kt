package com.example.ui.components

import android.graphics.Rect as AndroidRect
import android.os.Build
import android.view.ActionMode
import android.view.Menu
import android.view.MenuItem
import android.view.View
import androidx.compose.ui.geometry.Rect
import androidx.compose.ui.platform.TextToolbar
import androidx.compose.ui.platform.TextToolbarStatus
import java.util.Collections
import java.util.IdentityHashMap
import kotlin.math.roundToInt

class SafeTextToolbarRegistry {
    private val activeModes: MutableSet<ActionMode> =
        Collections.synchronizedSet(Collections.newSetFromMap(IdentityHashMap()))
    private val toolbars = Collections.synchronizedList(mutableListOf<SafeAndroidTextToolbar>())

    fun onActionModeStarted(mode: ActionMode) {
        if (mode.type == ActionMode.TYPE_FLOATING) {
            activeModes.add(mode)
        }
    }

    fun onActionModeFinished(mode: ActionMode) {
        activeModes.remove(mode)
        synchronized(toolbars) {
            toolbars.forEach { it.onExternalModeDestroyed(mode) }
        }
    }

    fun isActive(mode: ActionMode): Boolean = activeModes.contains(mode)

    fun markConsumed(mode: ActionMode): Boolean = activeModes.remove(mode)

    fun createToolbar(view: View): TextToolbar {
        val toolbar = SafeAndroidTextToolbar(view, this)
        toolbars.add(toolbar)
        return toolbar
    }
}

private class SafeAndroidTextToolbar(
    private val view: View,
    private val registry: SafeTextToolbarRegistry
) : TextToolbar {

    private var actionMode: ActionMode? = null
    private var contentRect: Rect = Rect.Zero
    private var onCopyRequested: (() -> Unit)? = null
    private var onPasteRequested: (() -> Unit)? = null
    private var onCutRequested: (() -> Unit)? = null
    private var onSelectAllRequested: (() -> Unit)? = null

    override var status: TextToolbarStatus = TextToolbarStatus.Hidden
        private set

    fun onExternalModeDestroyed(mode: ActionMode) {
        if (actionMode === mode) {
            actionMode = null
            status = TextToolbarStatus.Hidden
        }
    }

    override fun showMenu(
        rect: Rect,
        onCopyRequested: (() -> Unit)?,
        onPasteRequested: (() -> Unit)?,
        onCutRequested: (() -> Unit)?,
        onSelectAllRequested: (() -> Unit)?
    ) {
        if (!view.isAttachedToWindow || !view.hasWindowFocus()) {
            hide()
            return
        }

        this.contentRect = rect
        this.onCopyRequested = onCopyRequested
        this.onPasteRequested = onPasteRequested
        this.onCutRequested = onCutRequested
        this.onSelectAllRequested = onSelectAllRequested

        val existing = actionMode
        if (existing != null && !registry.isActive(existing)) {
            actionMode = null
        }

        val current = actionMode
        if (current == null) {
            status = TextToolbarStatus.Shown
            val started = runCatching {
                view.startActionMode(FloatingCallback(), ActionMode.TYPE_FLOATING)
            }.getOrNull()
            if (started != null) {
                registry.onActionModeStarted(started)
                actionMode = started
            } else {
                status = TextToolbarStatus.Hidden
            }
        } else {
            runCatching {
                if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.M) {
                    current.invalidateContentRect()
                }
                current.invalidate()
            }.onFailure {
                actionMode = null
                status = TextToolbarStatus.Hidden
            }
        }
    }

    override fun hide() {
        status = TextToolbarStatus.Hidden
        val mode = actionMode
        actionMode = null
        if (mode != null && registry.markConsumed(mode)) {
            runCatching { mode.finish() }
        }
    }

    private inner class FloatingCallback : ActionMode.Callback2() {
        override fun onCreateActionMode(mode: ActionMode, menu: Menu): Boolean {
            populateMenu(menu)
            return menu.size() > 0
        }

        override fun onPrepareActionMode(mode: ActionMode, menu: Menu): Boolean {
            menu.clear()
            populateMenu(menu)
            return true
        }

        override fun onActionItemClicked(mode: ActionMode, item: MenuItem): Boolean {
            when (item.itemId) {
                MENU_COPY -> onCopyRequested?.invoke()
                MENU_PASTE -> onPasteRequested?.invoke()
                MENU_CUT -> onCutRequested?.invoke()
                MENU_SELECT_ALL -> onSelectAllRequested?.invoke()
                else -> return false
            }
            hide()
            return true
        }

        override fun onDestroyActionMode(mode: ActionMode) {
            registry.markConsumed(mode)
            if (actionMode === mode) {
                actionMode = null
                status = TextToolbarStatus.Hidden
            }
        }

        override fun onGetContentRect(mode: ActionMode, view: View, outRect: AndroidRect) {
            outRect.set(
                contentRect.left.roundToInt(),
                contentRect.top.roundToInt(),
                contentRect.right.roundToInt(),
                contentRect.bottom.roundToInt()
            )
        }

        private fun populateMenu(menu: Menu) {
            if (onCopyRequested != null) {
                menu.add(Menu.NONE, MENU_COPY, 0, android.R.string.copy)
                    .setShowAsAction(MenuItem.SHOW_AS_ACTION_IF_ROOM)
            }
            if (onPasteRequested != null) {
                menu.add(Menu.NONE, MENU_PASTE, 1, android.R.string.paste)
                    .setShowAsAction(MenuItem.SHOW_AS_ACTION_IF_ROOM)
            }
            if (onCutRequested != null) {
                menu.add(Menu.NONE, MENU_CUT, 2, android.R.string.cut)
                    .setShowAsAction(MenuItem.SHOW_AS_ACTION_IF_ROOM)
            }
            if (onSelectAllRequested != null) {
                menu.add(Menu.NONE, MENU_SELECT_ALL, 3, android.R.string.selectAll)
                    .setShowAsAction(MenuItem.SHOW_AS_ACTION_IF_ROOM)
            }
        }
    }

    private companion object {
        const val MENU_COPY = 0
        const val MENU_PASTE = 1
        const val MENU_CUT = 2
        const val MENU_SELECT_ALL = 3
    }
}
