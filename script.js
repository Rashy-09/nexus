document.addEventListener('DOMContentLoaded', () => {
    const chatMessages = document.getElementById('chat-messages');
    const messageInput = document.getElementById('message-input');
    const sendBtn = document.getElementById('send-btn');
    const typingIndicator = document.getElementById('typing-indicator');

    // Sidebar elements
    const sidebarToggleBtn = document.getElementById('sidebar-toggle-btn');
    const sidebar = document.getElementById('sidebar');
    const newChatBtn = document.getElementById('new-chat-btn');
    const chatHistoryList = document.getElementById('chat-history-list');

    // Image attachment elements
    const attachBtn = document.querySelector('.attach-btn');
    const imageInput = document.getElementById('image-input');
    const imagePreviewContainer = document.getElementById('image-preview-container');
    const imagePreview = document.getElementById('image-preview');
    const removeImageBtn = document.getElementById('remove-image-btn');
    
    // Options menu elements
    const optionsBtn = document.getElementById('options-btn');
    const dropdownMenu = document.getElementById('dropdown-menu');
    const clearChatBtn = document.getElementById('clear-chat-btn');
    const toggleThemeBtn = document.getElementById('toggle-theme-btn');
    const changePersonaBtn = document.getElementById('change-persona-btn');
    const personaModal = document.getElementById('persona-modal');
    const closeModalBtn = document.getElementById('close-modal-btn');
    const savePersonaBtn = document.getElementById('save-persona-btn');
    const personaSelect = document.getElementById('persona-select');

    let currentSystemInstruction = personaSelect.value;
    
    let selectedImageBase64 = null;
    let selectedImageMimeType = null;

    // Chat History State
    let currentChatId = Date.now().toString();
    let chats = JSON.parse(localStorage.getItem('novaChats')) || {};
    
    function saveChats() {
        localStorage.setItem('novaChats', JSON.stringify(chats));
    }

    let contextChatId = null;
    const chatItemMenu = document.getElementById('chat-item-menu');
    const renameChatBtn = document.getElementById('rename-chat-btn');
    const deleteChatBtn = document.getElementById('delete-chat-btn');

    function renderSidebar() {
        chatHistoryList.innerHTML = '';
        const sortedChatIds = Object.keys(chats).sort((a, b) => b - a);
        
        sortedChatIds.forEach(id => {
            const chat = chats[id];
            const li = document.createElement('li');
            li.classList.add('history-item');
            if (id === currentChatId) li.classList.add('active');
            
            // Generate a title based on the first user message
            let title = chat.title || "New Chat";
            if (!chat.title && chat.messages.length > 0) {
                const firstUserMsg = chat.messages.find(m => m.isUser);
                if (firstUserMsg) title = firstUserMsg.text.substring(0, 30) + (firstUserMsg.text.length > 30 ? '...' : '');
            }
            
            const titleSpan = document.createElement('span');
            titleSpan.classList.add('history-item-title');
            titleSpan.textContent = title;
            li.appendChild(titleSpan);
            
            const optionsBtn = document.createElement('button');
            optionsBtn.classList.add('item-options-btn');
            optionsBtn.innerHTML = '<i class="fa-solid fa-ellipsis"></i>';
            optionsBtn.addEventListener('click', (e) => {
                e.stopPropagation();
                contextChatId = id;
                const rect = optionsBtn.getBoundingClientRect();
                chatItemMenu.style.top = `${rect.bottom + window.scrollY}px`;
                chatItemMenu.style.left = `${rect.left + window.scrollX}px`;
                chatItemMenu.classList.remove('hidden');
                dropdownMenu.classList.add('hidden');
            });
            li.appendChild(optionsBtn);
            
            li.addEventListener('click', () => {
                loadChat(id);
                if (window.innerWidth <= 768) sidebar.classList.remove('open');
            });
            chatHistoryList.appendChild(li);
        });
    }

    function loadChat(id) {
        currentChatId = id;
        chatMessages.innerHTML = '';
        const chat = chats[id] || { messages: [] };
        
        if (chat.messages.length === 0) {
            addMessageToUI("Hello! I'm Nova. How can I help you today?", false, false);
        } else {
            chat.messages.forEach(msg => {
                addMessageToUI(msg.text, msg.isUser, false);
            });
        }
        renderSidebar();
        scrollToBottom();
    }

    function createNewChat() {
        currentChatId = Date.now().toString();
        chats[currentChatId] = { messages: [] };
        saveChats();
        loadChat(currentChatId);
    }

    // Initialize state
    if (Object.keys(chats).length === 0) {
        createNewChat();
    } else {
        const sortedIds = Object.keys(chats).sort((a, b) => b - a);
        loadChat(sortedIds[0]);
    }

    function getCurrentTime() {
        const now = new Date();
        return now.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
    }

    function scrollToBottom() {
        chatMessages.scrollTop = chatMessages.scrollHeight;
    }

    // Internal function to just add to UI without saving
    function addMessageToUI(text, isUser = false, save = true) {
        const messageDiv = document.createElement('div');
        messageDiv.classList.add('message');
        messageDiv.classList.add(isUser ? 'user-message' : 'bot-message');

        const contentDiv = document.createElement('div');
        contentDiv.classList.add('message-content');
        
        const p = document.createElement('p');
        p.textContent = text;
        contentDiv.appendChild(p);

        const timestampSpan = document.createElement('span');
        timestampSpan.classList.add('timestamp');
        timestampSpan.textContent = getCurrentTime();

        messageDiv.appendChild(contentDiv);
        messageDiv.appendChild(timestampSpan);

        chatMessages.appendChild(messageDiv);
        scrollToBottom();

        if (save) {
            if (!chats[currentChatId]) chats[currentChatId] = { messages: [] };
            chats[currentChatId].messages.push({ text, isUser });
            saveChats();
            renderSidebar();
        }
    }

    async function handleSend() {
        const text = messageInput.value.trim();
        if (text === '') return;

        // Add user message to UI and save
        addMessageToUI(text, true, true);
        messageInput.value = '';
        messageInput.focus();

        typingIndicator.classList.remove('hidden');
        scrollToBottom();

        try {
            const requestBody = { 
                message: text,
                systemInstruction: currentSystemInstruction
            };
            if (selectedImageBase64) {
                requestBody.image = {
                    data: selectedImageBase64,
                    mimeType: selectedImageMimeType
                };
            }

            const response = await fetch('/api/chat', {
                method: 'POST',
                headers: {
                    'Content-Type': 'application/json'
                },
                body: JSON.stringify(requestBody)
            });

            if (selectedImageBase64) removeImageBtn.click();

            if (!response.ok) throw new Error('Network response was not ok');

            const data = await response.json();
            
            typingIndicator.classList.add('hidden');
            
            // Add bot message to UI and save
            addMessageToUI(data.reply || "Sorry, I couldn't generate a response.", false, true);
        } catch (error) {
            console.error('Error:', error);
            typingIndicator.classList.add('hidden');
            addMessageToUI("Sorry, I'm having trouble connecting to the server.", false, false);
        }
    }

    // Sidebar Event Listeners
    sidebarToggleBtn.addEventListener('click', () => {
        sidebar.classList.toggle('open');
    });

    newChatBtn.addEventListener('click', () => {
        createNewChat();
        if (window.innerWidth <= 768) sidebar.classList.remove('open');
    });

    // Options menu toggle
    optionsBtn.addEventListener('click', (e) => {
        e.stopPropagation();
        dropdownMenu.classList.toggle('hidden');
    });

    document.addEventListener('click', (e) => {
        if (!optionsBtn.contains(e.target) && !dropdownMenu.contains(e.target)) {
            dropdownMenu.classList.add('hidden');
        }
        if (chatItemMenu && !chatItemMenu.contains(e.target) && !e.target.closest('.item-options-btn')) {
            chatItemMenu.classList.add('hidden');
        }
    });

    // Rename Chat
    renameChatBtn.addEventListener('click', () => {
        chatItemMenu.classList.add('hidden');
        if (!contextChatId) return;
        const newName = prompt("Enter new name for this chat:", chats[contextChatId].title || "");
        if (newName !== null && newName.trim() !== "") {
            chats[contextChatId].title = newName.trim();
            saveChats();
            renderSidebar();
        }
    });

    // Delete Chat
    deleteChatBtn.addEventListener('click', () => {
        chatItemMenu.classList.add('hidden');
        if (!contextChatId) return;
        if (confirm("Are you sure you want to delete this chat?")) {
            delete chats[contextChatId];
            saveChats();
            if (contextChatId === currentChatId) {
                const remainingIds = Object.keys(chats).sort((a, b) => b - a);
                if (remainingIds.length > 0) {
                    loadChat(remainingIds[0]);
                } else {
                    createNewChat();
                }
            } else {
                renderSidebar();
            }
        }
    });

    // Clear Chat
    clearChatBtn.addEventListener('click', () => {
        chats[currentChatId] = { messages: [] };
        saveChats();
        loadChat(currentChatId);
        dropdownMenu.classList.add('hidden');
    });

    // Toggle Theme
    toggleThemeBtn.addEventListener('click', () => {
        document.body.classList.toggle('light-theme');
        dropdownMenu.classList.add('hidden');
    });

    // Change Persona
    changePersonaBtn.addEventListener('click', () => {
        personaModal.classList.remove('hidden');
        dropdownMenu.classList.add('hidden');
    });

    closeModalBtn.addEventListener('click', () => {
        personaModal.classList.add('hidden');
    });

    savePersonaBtn.addEventListener('click', () => {
        currentSystemInstruction = personaSelect.value;
        personaModal.classList.add('hidden');
        addMessageToUI(`Personality updated!`, false, false);
    });

    attachBtn.addEventListener('click', () => {
        imageInput.click();
    });

    imageInput.addEventListener('change', function() {
        const file = this.files[0];
        if (file) {
            selectedImageMimeType = file.type;
            const reader = new FileReader();
            reader.onload = function(e) {
                imagePreview.src = e.target.result;
                imagePreviewContainer.classList.remove('hidden');
                selectedImageBase64 = e.target.result.split(',')[1];
            }
            reader.readAsDataURL(file);
        }
    });

    removeImageBtn.addEventListener('click', () => {
        imageInput.value = '';
        imagePreview.src = '';
        imagePreviewContainer.classList.add('hidden');
        selectedImageBase64 = null;
        selectedImageMimeType = null;
    });

    sendBtn.addEventListener('click', handleSend);

    messageInput.addEventListener('keypress', (e) => {
        if (e.key === 'Enter') handleSend();
    });

    messageInput.focus();
});
