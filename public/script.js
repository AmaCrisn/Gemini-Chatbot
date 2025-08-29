const form = document.getElementById('chat-form');
const input = document.getElementById('user-input');
const chatBox = document.getElementById('chat-box');
const sendButton = form.querySelector('button'); // Get the button
// Function to append a new message to the chat box
function appendMessage(sender, text) {
  const msg = document.createElement('div');
  msg.classList.add('message', sender);
  msg.textContent = text;
  chatBox.appendChild(msg);
  chatBox.scrollTop = chatBox.scrollHeight;
  return msg; // Return the message element
}

// Formats the AI's plain text response into safe HTML.
// Handles paragraphs, bold, italics, and unordered lists.
function formatResponseAsHtml(text) {
  const processInline = (str) => {
    // Safely process inline markdown by escaping HTML characters first,
    // then applying formatting.
    return str
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/\*\*(.*?)\*\*/g, '<strong>$1</strong>')
      .replace(/\*(.*?)\*/g, '<em>$1</em>');
  };

  const lines = text.split('\n');
  let html = '';
  let inList = false;

  for (const line of lines) {
    if (line.trim().startsWith('* ')) {
      if (!inList) {
        html += '<ul>';
        inList = true;
      }
      html += `<li>${processInline(line.trim().substring(2))}</li>`;
    } else {
      if (inList) {
        html += '</ul>';
        inList = false;
      }
      if (line.trim() !== '') {
        html += `<p>${processInline(line)}</p>`;
      }
    }
  }

  if (inList) {
    html += '</ul>';
  }

  return html;
}

form.addEventListener('submit', async function (e) {
  e.preventDefault();

  const userMessage = input.value.trim();
  if (!userMessage) return;

  // Disable form controls during submission
  sendButton.disabled = true;
  input.disabled = true;

  // 1. Add the user's message to the chat box
  appendMessage('user', userMessage);
  input.value = '';
  // Reset textarea height after sending
  input.style.height = 'auto';
  input.style.overflowY = 'hidden';

  // 2. Show a temporary typing indicator
  const thinkingMsg = appendMessage('bot', '');
  thinkingMsg.classList.add('typing-indicator');
  thinkingMsg.innerHTML = `
    <span></span>
    <span></span>
    <span></span>
  `;

  try {
    // 3. Send the user's message to the backend
    const response = await fetch('/api/chat', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        messages: [{ role: 'user', content: userMessage }],
      }),
    });

    if (!response.ok) {
      throw new Error(`Server responded with status: ${response.status}`);
    }

    const data = await response.json();

    // 4. Replace the typing indicator with the formatted AI reply or an error
    thinkingMsg.classList.remove('typing-indicator');
    if (data && data.result) {
      // Use innerHTML to render formatted response
      thinkingMsg.innerHTML = formatResponseAsHtml(data.result);
    } else {
      thinkingMsg.textContent = 'Sorry, no response received.';
    }
  } catch (error) {
    console.error('Error fetching chat response:', error);
    // 5. Handle errors by replacing the indicator with an error message
    thinkingMsg.classList.remove('typing-indicator');
    thinkingMsg.textContent = 'Failed to get response from server.';
  } finally {
    // Re-enable input. Button remains disabled because input is empty.
    input.disabled = false;
    input.focus();
    // Ensure the chat box is scrolled to the bottom
    chatBox.scrollTop = chatBox.scrollHeight;
  }
});

const TEXTAREA_MAX_HEIGHT = 140; // Corresponds to max-height in CSS

// Disable button on page load since input is empty
sendButton.disabled = true;

// Auto-resize textarea as user types and manage button state
input.addEventListener('input', () => {
  input.style.height = 'auto'; // Reset height to recalculate
  const scrollHeight = input.scrollHeight;

  if (scrollHeight > TEXTAREA_MAX_HEIGHT) {
    input.style.height = `${TEXTAREA_MAX_HEIGHT}px`;
    input.style.overflowY = 'auto'; // Show scrollbar when max-height is reached
  } else {
    input.style.height = `${scrollHeight}px`;
    input.style.overflowY = 'hidden'; // Hide scrollbar
  }

  // Enable/disable send button based on input content
  sendButton.disabled = input.value.trim() === '';
});

// Handle Enter to submit, Shift+Enter for a new line
input.addEventListener('keydown', (e) => {
  if (e.key === 'Enter' && !e.shiftKey) {
    e.preventDefault(); // Prevent new line on Enter
    // Trigger form submission only if the button is not disabled
    if (!sendButton.disabled) {
      form.requestSubmit(); // Programmatically submit the form
    }
  }
});
