/* Le strict nécessaire d'Expo, pour essayer le vrai LabView.kt sans téléphone. */
package expo.modules.kotlin.viewevent

import kotlin.properties.ReadOnlyProperty

fun interface ViewEventCallback<T> { operator fun invoke(arg: T) }
class Sent { companion object { val messages = java.util.concurrent.CopyOnWriteArrayList<Any?>() } }
class EventDispatcher : ReadOnlyProperty<Any, ViewEventCallback<Map<String, Any?>>> {
  override fun getValue(thisRef: Any, property: kotlin.reflect.KProperty<*>) = ViewEventCallback<Map<String, Any?>> { Sent.messages.add(it) }
}
