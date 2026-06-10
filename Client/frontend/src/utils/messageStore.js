// src/utils/messageStore.js
// Centralized store for all notifications/messages with navigation metadata

const PREFIX = 'messages_v1';

function getKey() {
  return PREFIX;
}

export function getMessages() {
  try {
    const raw = localStorage.getItem(getKey());
    return raw ? JSON.parse(raw) : [];
  } catch (e) {
    console.error('messageStore: read error', e);
    return [];
  }
}

export function addMessage(message) {
  try {
    const messages = getMessages();
    const newMessage = {
      id: Date.now(),
      timestamp: new Date().toISOString(),
      ...message,
    };
    messages.unshift(newMessage);
    if (messages.length > 200) messages.pop(); // limit to 200
    localStorage.setItem(getKey(), JSON.stringify(messages));
    // Emit event for real-time UI updates
    window.dispatchEvent(new CustomEvent('messageStore:changed', { detail: { message: newMessage } }));
    return newMessage.id;
  } catch (e) {
    console.error('messageStore: write error', e);
  }
}

export function clearMessages() {
  try {
    localStorage.setItem(getKey(), JSON.stringify([]));
    window.dispatchEvent(new CustomEvent('messageStore:changed', { detail: { cleared: true } }));
  } catch (e) {
    console.error('messageStore: clear error', e);
  }
}

export function deleteMessage(id) {
  try {
    const messages = getMessages();
    const filtered = messages.filter((m) => m.id !== id);
    localStorage.setItem(getKey(), JSON.stringify(filtered));
    window.dispatchEvent(new CustomEvent('messageStore:changed'));
  } catch (e) {
    console.error('messageStore: delete error', e);
  }
}

export function getMessagesByType(type) {
  return getMessages().filter((m) => m.type === type);
}
