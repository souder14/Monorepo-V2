'use client';

import React, { useState, useEffect, useRef } from 'react';
import {
  Search,
  Filter,
  MoreVertical,
  Phone,
  Video,
  Info,
  Send,
  Paperclip,
  Smile,
  Sparkles,
  Check,
  CheckCheck,
  ChevronLeft,
  Instagram,
  MessageSquare,
  Calendar,
  Clock,
  DollarSign,
  User,
  Zap,
  Archive,
  Trash2,
  Mail,
  MailOpen,
  Star,
  X
} from 'lucide-react';

// --- Types & Mock Data ---

type Message = {
  id: string;
  sender: 'user' | 'staff' | 'ai' | 'system';
  content: string;
  timestamp: string;
  status?: 'sent' | 'delivered' | 'read';
};

type Conversation = {
  id: string;
  user: {
    name: string;
    avatar: string;
    platform: 'sms' | 'instagram';
    status: 'online' | 'offline';
  };
  lastMessage: string;
  unreadCount: number;
  timeAgo: string;
  isAiHandling: boolean;
  isStarred?: boolean;
  messages: Message[];
};

const MOCK_CONVERSATIONS: Conversation[] = [
  {
    id: '1',
    user: { name: 'Emma Watson', avatar: 'https://picsum.photos/100/100?random=1', platform: 'instagram', status: 'online' },
    lastMessage: 'Does 2 PM work instead?',
    unreadCount: 2,
    timeAgo: '2m',
    isAiHandling: true,
    messages: [
      { id: 'm1', sender: 'user', content: 'Hi, I need to reschedule my appointment.', timestamp: '10:30 AM' },
      { id: 'm2', sender: 'ai', content: 'Hi Emma! No problem. I see you are booked for a Cut & Color tomorrow at 10 AM. When would you like to move it to?', timestamp: '10:30 AM' },
      { id: 'm3', sender: 'user', content: 'Does 2 PM work instead?', timestamp: '10:32 AM' },
    ]
  },
  {
    id: '2',
    user: { name: 'Chloe Davis', avatar: 'https://picsum.photos/100/100?random=2', platform: 'sms', status: 'offline' },
    lastMessage: 'Thanks, see you then!',
    unreadCount: 0,
    timeAgo: '1h',
    isAiHandling: false,
    messages: [
      { id: 'm1', sender: 'ai', content: 'Your appointment is confirmed for Friday at 4 PM.', timestamp: 'Yesterday' },
      { id: 'm2', sender: 'user', content: 'Thanks, see you then!', timestamp: '9:00 AM' },
    ]
  },
  {
    id: '3',
    user: { name: 'Sarah Miller', avatar: 'https://picsum.photos/100/100?random=3', platform: 'instagram', status: 'offline' },
    lastMessage: 'Is there a cancellation list?',
    unreadCount: 1,
    timeAgo: '3h',
    isAiHandling: true,
    messages: [
      { id: 'm1', sender: 'user', content: 'Do you have anything sooner than next Tuesday?', timestamp: '8:15 AM' },
      { id: 'm2', sender: 'ai', content: 'Currently, Tuesday at 11 AM is our earliest opening for a Full Set.', timestamp: '8:16 AM' },
      { id: 'm3', sender: 'user', content: 'Is there a cancellation list?', timestamp: '8:20 AM' },
    ]
  },
  {
    id: '4',
    user: { name: 'Mike Ross', avatar: 'https://picsum.photos/100/100?random=4', platform: 'sms', status: 'offline' },
    lastMessage: 'Deposit sent.',
    unreadCount: 0,
    timeAgo: '1d',
    isAiHandling: true,
    messages: [
      { id: 'm1', sender: 'system', content: 'Appointment Created: Mens Cut - June 12th', timestamp: 'Yesterday' },
      { id: 'm2', sender: 'ai', content: 'Hi Mike, please secure your booking with a $20 deposit here: ava.link/pay/123', timestamp: 'Yesterday' },
      { id: 'm3', sender: 'user', content: 'Deposit sent.', timestamp: 'Yesterday' },
      { id: 'm4', sender: 'system', content: 'Payment Received: $20.00', timestamp: 'Yesterday' },
    ]
  },
];

// --- Swipeable Item Component ---

interface SwipeableItemProps {
  conversation: Conversation;
  isSelected: boolean;
  onClick: () => void;
  onLongPress: () => void;
  onArchive: () => void;
  onToggleRead: () => void;
}

const SwipeableItem: React.FC<SwipeableItemProps> = ({
  conversation,
  isSelected,
  onClick,
  onLongPress,
  onArchive,
  onToggleRead
}) => {
  const [offsetX, setOffsetX] = useState(0);
  const [isSwiping, setIsSwiping] = useState(false);
  const touchStartX = useRef<number | null>(null);
  const longPressTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const isLongPressTriggered = useRef(false);

  const resetSwipe = () => {
    setOffsetX(0);
    setIsSwiping(false);
  };

  const handleTouchStart = (e: React.TouchEvent) => {
    touchStartX.current = e.touches[0].clientX;
    isLongPressTriggered.current = false;

    // Start Long Press Timer
    longPressTimer.current = setTimeout(() => {
      isLongPressTriggered.current = true;
      if (navigator.vibrate) navigator.vibrate(50);
      onLongPress();
    }, 500);
  };

  const handleTouchMove = (e: React.TouchEvent) => {
    if (touchStartX.current === null) return;

    const currentX = e.touches[0].clientX;
    const diff = currentX - touchStartX.current;

    // Cancel long press if moved more than 10px
    if (Math.abs(diff) > 10) {
      if (longPressTimer.current) {
        clearTimeout(longPressTimer.current);
        longPressTimer.current = null;
      }
      setIsSwiping(true);
      // Limit swipe distance visually
      if (Math.abs(diff) < 150) {
        setOffsetX(diff);
      }
    }
  };

  const handleTouchEnd = () => {
    // Clear long press timer
    if (longPressTimer.current) {
      clearTimeout(longPressTimer.current);
      longPressTimer.current = null;
    }

    if (isSwiping) {
      if (offsetX > 80) {
        // Swipe Right -> Toggle Read
        onToggleRead();
      } else if (offsetX < -80) {
        // Swipe Left -> Archive
        onArchive();
      }
    }

    resetSwipe();
    touchStartX.current = null;
  };

  const handleClick = (e: React.MouseEvent) => {
    // Prevent click if we just finished a long press or swipe
    if (isLongPressTriggered.current || isSwiping) return;
    onClick();
  };

  // Mouse events for desktop long press simulation
  const handleMouseDown = () => {
    isLongPressTriggered.current = false;
    longPressTimer.current = setTimeout(() => {
      isLongPressTriggered.current = true;
      onLongPress();
    }, 600);
  };

  const handleMouseUp = () => {
    if (longPressTimer.current) {
      clearTimeout(longPressTimer.current);
      longPressTimer.current = null;
    }
  };

  return (
    <div
      className="relative overflow-hidden border-b border-border select-none touch-pan-y transition-colors duration-200"
      onTouchStart={handleTouchStart}
      onTouchMove={handleTouchMove}
      onTouchEnd={handleTouchEnd}
      onMouseDown={handleMouseDown}
      onMouseUp={handleMouseUp}
      onMouseLeave={handleMouseUp}
    >
      {/* Background Actions */}
      <div className="absolute inset-0 flex items-center justify-between pointer-events-none">
        {/* Left Action (Swipe Right) */}
        <div
          className="h-full bg-blue-600 flex items-center pl-6 transition-opacity duration-200"
          style={{ width: '100%', opacity: offsetX > 0 ? 1 : 0 }}
        >
          {conversation.unreadCount > 0 ? (
            <MailOpen className="text-white" size={24} />
          ) : (
            <Mail className="text-white" size={24} />
          )}
        </div>

        {/* Right Action (Swipe Left) */}
        <div
          className="h-full bg-red-600 flex items-center justify-end pr-6 transition-opacity duration-200"
          style={{ width: '100%', opacity: offsetX < 0 ? 1 : 0 }}
        >
          <Archive className="text-white" size={24} />
        </div>
      </div>

      {/* Foreground Content */}
      <div
        onClick={handleClick}
        className={`relative p-4 cursor-pointer hover:bg-muted/50 transition-colors duration-200 bg-background md:bg-card/40 md:backdrop-blur-sm ${isSelected ? 'bg-primary-50/80 dark:bg-primary-500/10 border-l-2 border-primary-500' : 'border-l-2 border-transparent'
          }`}
        style={{
          transform: `translateX(${offsetX}px)`,
          willChange: 'transform', // PERFORMANCE: Promote to GPU layer for smoother swipes
        }}
      >
        <div className="flex gap-4">
          <div className="relative pointer-events-none">
            <img src={conversation.user.avatar} alt={conversation.user.name} className="w-12 h-12 rounded-full object-cover ring-2 ring-background" />
            <div className={`absolute -bottom-1 -right-1 p-1 rounded-full bg-background border border-border flex items-center justify-center`}>
              {conversation.user.platform === 'instagram' ? <Instagram size={10} className="text-pink-500" /> : <MessageSquare size={10} className="text-blue-500" />}
            </div>
          </div>

          <div className="flex-1 min-w-0 pointer-events-none pt-0.5">
            <div className="flex justify-between items-start mb-1">
              <h3 className={`text-sm font-bold truncate ${conversation.unreadCount > 0 ? 'text-foreground' : 'text-muted-foreground'}`}>
                {conversation.user.name}
              </h3>
              <span className="text-xs text-muted-foreground whitespace-nowrap">{conversation.timeAgo}</span>
            </div>
            <p className={`text-sm truncate ${conversation.unreadCount > 0 ? 'text-foreground font-medium' : 'text-muted-foreground'}`}>
              {conversation.isAiHandling && <Sparkles size={12} className="inline mr-1 text-primary-500" />}
              {conversation.lastMessage}
            </p>
          </div>
        </div>
      </div>
    </div>
  );
};

// --- Main Component ---

interface InboxProps {
  onMobileThreadViewChange?: (isHidden: boolean) => void;
  onConversationChange?: (isViewingConversation: boolean, contactName: string) => void;
  triggerBackToList?: boolean;
}

const Inbox: React.FC<InboxProps> = ({ onMobileThreadViewChange, onConversationChange, triggerBackToList }) => {
  const [conversations, setConversations] = useState(MOCK_CONVERSATIONS);
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [showRightSidebar, setShowRightSidebar] = useState(true);
  const [aiAutopilot, setAiAutopilot] = useState(true);

  // Context Menu State
  const [contextMenuTarget, setContextMenuTarget] = useState<string | null>(null);

  const activeConversation = conversations.find(c => c.id === selectedId);

  // Notify parent layout to hide mobile nav when a thread is open
  useEffect(() => {
    if (onMobileThreadViewChange) {
      onMobileThreadViewChange(!!selectedId);
    }
  }, [selectedId, onMobileThreadViewChange]);

  // Notify parent about conversation changes for Header display
  useEffect(() => {
    const contactName = activeConversation?.user.name || '';
    onConversationChange?.(!!selectedId, contactName);
  }, [selectedId, activeConversation, onConversationChange]);

  // Handle back trigger from Header
  useEffect(() => {
    if (triggerBackToList) {
      setSelectedId(null);
    }
  }, [triggerBackToList]);

  // Handlers
  const handleArchive = (id: string) => {
    setConversations(prev => prev.filter(c => c.id !== id));
    if (selectedId === id) setSelectedId(null);
  };

  const handleToggleRead = (id: string) => {
    setConversations(prev => prev.map(c =>
      c.id === id ? { ...c, unreadCount: c.unreadCount > 0 ? 0 : 1 } : c
    ));
  };

  const handleToggleStar = (id: string) => {
    setConversations(prev => prev.map(c =>
      c.id === id ? { ...c, isStarred: !c.isStarred } : c
    ));
    setContextMenuTarget(null);
  };

  const getContextMenuConversation = () => {
    return conversations.find(c => c.id === contextMenuTarget);
  };

  return (
    <div className="flex h-full bg-transparent animate-fade-in relative overflow-hidden transition-colors duration-300">

      {/* --- Context Menu (Bottom Sheet/Modal) --- */}
      {contextMenuTarget && (
        <div
          className="fixed inset-0 z-50 bg-black/60 backdrop-blur-sm flex items-end md:items-center justify-center animate-fade-in"
          onClick={() => setContextMenuTarget(null)}
        >
          <div
            className="w-full md:w-[400px] bg-card border border-border md:rounded-3xl rounded-t-3xl shadow-2xl overflow-hidden animate-slide-up transition-colors duration-300"
            onClick={e => e.stopPropagation()}
          >
            {/* Handle for mobile */}
            <div className="flex justify-center pt-3 pb-1 md:hidden">
              <div className="w-12 h-1.5 bg-muted rounded-full"></div>
            </div>

            {(() => {
              const target = getContextMenuConversation();
              if (!target) return null;
              return (
                <div className="p-4">
                  <div className="flex items-center gap-3 mb-6 p-2">
                    <img src={target.user.avatar} className="w-12 h-12 rounded-full ring-2 ring-border" />
                    <div>
                      <h3 className="font-bold text-foreground">{target.user.name}</h3>
                      <p className="text-sm text-muted-foreground truncate max-w-[200px]">{target.lastMessage}</p>
                    </div>
                  </div>

                  <div className="space-y-2">
                    <button
                      onClick={() => { handleToggleRead(target.id); setContextMenuTarget(null); }}
                      className="w-full flex items-center gap-3 p-4 rounded-2xl bg-muted/50 hover:bg-muted transition-colors text-foreground font-medium"
                    >
                      {target.unreadCount > 0 ? <MailOpen size={20} /> : <Mail size={20} />}
                      {target.unreadCount > 0 ? "Mark as Read" : "Mark as Unread"}
                    </button>

                    <button
                      onClick={() => handleToggleStar(target.id)}
                      className="w-full flex items-center gap-3 p-4 rounded-2xl bg-muted/50 hover:bg-muted transition-colors text-foreground font-medium"
                    >
                      <Star size={20} className={target.isStarred ? "fill-yellow-500 text-yellow-500" : ""} />
                      {target.isStarred ? "Unstar Conversation" : "Star Conversation"}
                    </button>

                    <button
                      onClick={() => { handleArchive(target.id); setContextMenuTarget(null); }}
                      className="w-full flex items-center gap-3 p-4 rounded-2xl bg-muted/50 hover:bg-muted transition-colors text-foreground font-medium"
                    >
                      <Archive size={20} />
                      Archive
                    </button>

                    <button
                      onClick={() => { handleArchive(target.id); setContextMenuTarget(null); }}
                      className="w-full flex items-center gap-3 p-4 rounded-2xl bg-red-500/10 hover:bg-red-500/20 transition-colors text-red-500 font-medium"
                    >
                      <Trash2 size={20} />
                      Delete
                    </button>
                  </div>

                  <button
                    onClick={() => setContextMenuTarget(null)}
                    className="w-full py-4 mt-4 font-bold text-muted-foreground hover:text-foreground md:hidden"
                  >
                    Cancel
                  </button>
                </div>
              )
            })()}
          </div>
        </div>
      )}

      {/* --- LEFT COLUMN: Conversation List --- */}
      <div
        className={`${selectedId ? 'hidden lg:flex' : 'flex'} flex-col w-full lg:w-80 xl:w-96 border-r border-border bg-background md:bg-card/80 md:backdrop-blur-md transition-colors duration-300`}
      >
        {/* Header */}
        <div className="p-4 border-b border-border space-y-4 transition-colors duration-300">
          <div className="flex items-center gap-2">
            <div className="relative group flex-1">
              <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground group-focus-within:text-primary-500 transition-colors" />
              <input
                type="text"
                placeholder="Search messages..."
                className="w-full pl-9 pr-4 py-2.5 bg-muted/50 hover:bg-muted border border-transparent focus:bg-background focus:border-primary-500/50 rounded-xl text-sm focus:ring-4 focus:ring-primary-500/10 outline-none transition-all text-foreground placeholder:text-muted-foreground"
              />
            </div>
            <div className="flex gap-1">
              <button className="p-2.5 hover:bg-muted rounded-xl text-muted-foreground hover:text-foreground transition-colors border border-transparent hover:border-border">
                <Filter size={18} />
              </button>
              <button className="p-2.5 hover:bg-muted rounded-xl text-muted-foreground hover:text-foreground transition-colors border border-transparent hover:border-border">
                <MoreVertical size={18} />
              </button>
            </div>
          </div>

          <div className="flex gap-2 overflow-x-auto no-scrollbar pb-1">
            {['All', 'Unread', 'SMS', 'Instagram', 'Deposits'].map((filter, i) => (
              <button
                key={filter}
                className={`px-3 py-1 rounded-full text-xs font-bold whitespace-nowrap transition-colors border ${i === 0
                  ? 'bg-primary-600 text-white border-primary-600'
                  : 'bg-muted/30 border-border text-muted-foreground hover:bg-muted hover:text-foreground'
                  }`}
              >
                {filter}
              </button>
            ))}
          </div>
        </div>

        {/* List */}
        <div className="flex-1 overflow-y-auto no-scrollbar">
          {conversations.map((conv) => (
            <SwipeableItem
              key={conv.id}
              conversation={conv}
              isSelected={selectedId === conv.id}
              onClick={() => setSelectedId(conv.id)}
              onLongPress={() => setContextMenuTarget(conv.id)}
              onArchive={() => handleArchive(conv.id)}
              onToggleRead={() => handleToggleRead(conv.id)}
            />
          ))}
          {conversations.length === 0 && (
            <div className="p-8 text-center text-muted-foreground">
              <Archive size={32} className="mx-auto mb-2 opacity-20" />
              <p className="text-sm">No conversations</p>
            </div>
          )}
        </div>
      </div>

      {/* --- CENTER COLUMN: Chat Area --- */}
      {activeConversation ? (
        <div className={`${selectedId ? 'flex' : 'hidden lg:flex'} flex-col flex-1 bg-background relative h-full transition-colors duration-300`}>

          {/* Chat Header */}
          <div className="h-16 border-b border-border px-4 flex items-center justify-between bg-background md:bg-card/80 md:backdrop-blur-xl sticky top-0 z-10 transition-colors duration-300">
            <div className="flex items-center gap-3">
              <button
                onClick={() => setSelectedId(null)}
                className="lg:hidden p-2 -ml-2 text-muted-foreground hover:text-foreground"
              >
                <ChevronLeft size={20} />
              </button>

              <div className="relative">
                <img src={activeConversation.user.avatar} className="w-10 h-10 rounded-full object-cover ring-2 ring-border" />
                <span className="absolute bottom-0 right-0 w-2.5 h-2.5 bg-green-500 border-2 border-background rounded-full"></span>
              </div>

              <div>
                <h3 className="font-bold text-foreground text-sm flex items-center gap-2">
                  {activeConversation.user.name}
                  {activeConversation.user.platform === 'instagram'
                    ? <span className="text-[10px] px-1.5 py-0.5 rounded bg-pink-500/10 text-pink-500 font-bold border border-pink-500/20">IG</span>
                    : <span className="text-[10px] px-1.5 py-0.5 rounded bg-blue-500/10 text-blue-500 font-bold border border-blue-500/20">SMS</span>
                  }
                  {activeConversation.isStarred && <Star size={12} className="fill-yellow-500 text-yellow-500" />}
                </h3>
                <span className="text-xs text-muted-foreground flex items-center gap-1">
                  {activeConversation.isAiHandling ? (
                    <>
                      <Sparkles size={10} className="text-primary-500" />
                      Ava is replying
                    </>
                  ) : 'Manual Mode'}
                </span>
              </div>
            </div>

            <div className="flex items-center gap-2">
              <button
                onClick={() => setShowRightSidebar(!showRightSidebar)}
                className={`p-2 rounded-xl transition-colors ${showRightSidebar ? 'bg-muted text-foreground' : 'text-muted-foreground hover:bg-muted hover:text-foreground'}`}
              >
                <Info size={18} />
              </button>
              <div className="h-6 w-px bg-border mx-1 hidden sm:block"></div>
              <button className="hidden sm:flex p-2 text-muted-foreground hover:text-foreground hover:bg-muted rounded-xl transition-colors">
                <Phone size={18} />
              </button>
              <button className="hidden sm:flex p-2 text-muted-foreground hover:text-foreground hover:bg-muted rounded-xl transition-colors">
                <Video size={18} />
              </button>
            </div>
          </div>

          {/* Messages Area */}
          <div className="flex-1 overflow-y-auto p-4 space-y-6">
            <div className="text-center">
              <span className="text-xs font-bold text-muted-foreground bg-muted/50 border border-border px-3 py-1 rounded-full uppercase tracking-wider">Today</span>
            </div>

            {activeConversation.messages.map((msg) => (
              <div key={msg.id} className={`flex ${msg.sender === 'user' ? 'justify-start' : 'justify-end'}`}>

                {/* System Message */}
                {msg.sender === 'system' && (
                  <div className="w-full flex justify-center my-2">
                    <span className="text-[11px] font-bold text-muted-foreground flex items-center gap-1.5 px-3 py-1 rounded-full border border-border bg-muted/30">
                      <Check size={10} /> {msg.content}
                    </span>
                  </div>
                )}

                {/* User Message (Incoming) */}
                {msg.sender === 'user' && (
                  <div className="max-w-[80%] sm:max-w-[70%]">
                    <div className="bg-card border border-border text-foreground px-5 py-3.5 rounded-3xl rounded-tl-sm text-sm leading-relaxed shadow-sm backdrop-blur-sm transition-colors duration-300">
                      {msg.content}
                    </div>
                    <div className="mt-1 text-[10px] text-muted-foreground ml-2 font-medium">
                      {msg.timestamp}
                    </div>
                  </div>
                )}

                {/* AI/Staff Message (Outgoing) */}
                {(msg.sender === 'ai' || msg.sender === 'staff') && (
                  <div className="max-w-[80%] sm:max-w-[70%] flex flex-col items-end">
                    <div className={`px-5 py-3.5 rounded-3xl rounded-tr-sm text-sm leading-relaxed shadow-lg relative group border border-transparent transition-colors duration-300 ${msg.sender === 'ai'
                      ? 'bg-gradient-to-br from-primary-600 to-purple-600 text-white border-primary-500/20'
                      : 'bg-zinc-200 dark:bg-zinc-800 text-foreground dark:text-white'
                      }`}>
                      {msg.sender === 'ai' && (
                        <Sparkles size={14} className="absolute -left-6 top-1/2 -translate-y-1/2 text-primary-500 opacity-0 group-hover:opacity-100 transition-opacity" />
                      )}
                      {msg.content}
                    </div>
                    <div className="mt-1 text-[10px] text-muted-foreground flex items-center gap-1 mr-2 font-medium">
                      {msg.sender === 'ai' && <span className="flex items-center gap-0.5 text-primary-600 dark:text-primary-400 font-bold uppercase tracking-wider text-[9px]"><Sparkles size={8} /> Ava AI</span>}
                      {msg.sender === 'staff' && <span>You</span>}
                      <span>•</span>
                      {msg.timestamp}
                      {/* Read Receipts */}
                      <CheckCheck size={12} className="text-primary-500 ml-1" />
                    </div>
                  </div>
                )}
              </div>
            ))}
          </div>

          {/* Composer */}
          <div className="p-4 bg-background md:bg-card/80 md:backdrop-blur-xl border-t border-border transition-colors duration-300">
            {/* AI Control Bar */}
            <div className="flex items-center justify-between mb-3 px-1">
              <div className="flex items-center gap-2">
                <div
                  className={`flex items-center gap-2 px-3 py-1.5 rounded-full border transition-all cursor-pointer select-none ${aiAutopilot
                    ? 'bg-primary-500/10 border-primary-500/20 text-primary-600 dark:text-primary-400'
                    : 'bg-muted/50 border-transparent text-muted-foreground'
                    }`}
                  onClick={() => setAiAutopilot(!aiAutopilot)}
                >
                  <Zap size={12} className={aiAutopilot ? 'fill-primary-500 text-primary-500' : ''} />
                  <span className="text-xs font-bold">Ava Autopilot</span>
                  <div className={`w-8 h-4 rounded-full p-0.5 transition-colors ${aiAutopilot ? 'bg-primary-600' : 'bg-zinc-400 dark:bg-zinc-700'}`}>
                    <div className={`w-3 h-3 bg-white rounded-full shadow-sm transition-transform ${aiAutopilot ? 'translate-x-4' : 'translate-x-0'}`}></div>
                  </div>
                </div>
              </div>
              <div className="flex gap-2">
                <button className="text-xs font-bold text-muted-foreground hover:text-foreground px-2 py-1 hover:bg-muted rounded-lg transition-colors">Saved Replies</button>
                <button className="text-xs font-bold text-muted-foreground hover:text-foreground px-2 py-1 hover:bg-muted rounded-lg transition-colors">Internal Note</button>
              </div>
            </div>

            {/* Input Area */}
            <div className="relative flex items-end gap-2 bg-muted/30 border border-border rounded-3xl p-2 focus-within:ring-2 focus-within:ring-primary-500/20 focus-within:border-primary-500/50 transition-all hover:bg-muted/50">
              <button className="p-2.5 text-muted-foreground hover:text-primary-600 dark:hover:text-primary-400 hover:bg-muted rounded-2xl transition-colors">
                <Paperclip size={20} />
              </button>
              <textarea
                placeholder="Type a message..."
                className="flex-1 bg-transparent border-none outline-none resize-none py-2.5 max-h-32 min-h-[44px] text-sm text-foreground placeholder:text-muted-foreground font-medium"
                rows={1}
              />
              <button className="p-2.5 text-muted-foreground hover:text-primary-600 dark:hover:text-primary-400 hover:bg-muted rounded-2xl transition-colors">
                <Smile size={20} />
              </button>
              <button className="p-2.5 bg-primary-600 hover:bg-primary-500 text-white rounded-2xl shadow-lg shadow-primary-500/20 transition-transform active:scale-95">
                <Send size={18} />
              </button>
            </div>
            <div className="text-center mt-2">
              <p className="text-[10px] text-muted-foreground font-medium">
                {aiAutopilot ? "Ava will automatically reply if you don't respond within 5 minutes." : "Autopilot disabled. You are handling this conversation."}
              </p>
            </div>
          </div>

        </div>
      ) : (
        // Empty State (No Chat Selected)
        <div className="hidden lg:flex flex-col flex-1 items-center justify-center bg-muted/10 text-center p-8 transition-colors duration-300">
          <div className="w-24 h-24 bg-muted/30 border border-border rounded-full flex items-center justify-center mb-6 animate-blob">
            <MessageSquare size={40} className="text-primary-500" />
          </div>
          <h3 className="text-2xl font-bold text-foreground mb-2 tracking-tight">Select a conversation</h3>
          <p className="text-muted-foreground max-w-sm text-lg">
            Choose a chat from the left to view messages, details, and manage bookings.
          </p>
        </div>
      )}

      {/* --- RIGHT COLUMN: Client Details --- */}
      {/* Hidden on mobile/tablet unless toggled, hidden on lg if toggled off */}
      {activeConversation && showRightSidebar && (
        <div className="hidden xl:flex flex-col w-80 border-l border-border bg-card/80 backdrop-blur-md overflow-y-auto no-scrollbar transition-colors duration-300">

          <div className="p-8 text-center border-b border-border relative transition-colors duration-300">
            <div className="absolute inset-0 bg-gradient-to-b from-primary-500/5 to-transparent pointer-events-none"></div>
            <div className="w-24 h-24 mx-auto rounded-full p-1 bg-gradient-to-br from-primary-400 to-purple-600 mb-4 shadow-xl">
              <img src={activeConversation.user.avatar} className="w-full h-full rounded-full border-4 border-background object-cover" />
            </div>
            <h2 className="text-xl font-bold text-foreground tracking-tight">{activeConversation.user.name}</h2>
            <p className="text-sm text-muted-foreground mt-1 font-medium">New Client • Los Angeles, CA</p>

            <div className="flex justify-center gap-3 mt-6">
              <button className="p-3 rounded-2xl bg-muted/50 hover:bg-muted text-foreground transition-colors border border-border">
                <Phone size={18} />
              </button>
              <button className="p-3 rounded-2xl bg-muted/50 hover:bg-muted text-foreground transition-colors border border-border">
                <Instagram size={18} />
              </button>
              <button className="p-3 rounded-2xl bg-muted/50 hover:bg-muted text-foreground transition-colors border border-border">
                <User size={18} />
              </button>
            </div>
          </div>

          <div className="p-6 space-y-8">
            {/* Upcoming Appointment */}
            <div>
              <h4 className="text-xs font-bold text-muted-foreground uppercase tracking-widest mb-4">Next Appointment</h4>
              <div className="bg-card border border-border rounded-2xl p-4 shadow-sm hover:border-primary-500/30 transition-colors cursor-pointer group">
                <div className="flex items-start gap-4">
                  <div className="w-12 h-12 rounded-xl bg-primary-500/10 flex items-center justify-center text-primary-500 shrink-0 group-hover:scale-110 transition-transform">
                    <Calendar size={22} />
                  </div>
                  <div>
                    <div className="font-bold text-sm text-foreground">Cut & Color</div>
                    <div className="text-xs text-muted-foreground mt-1 flex items-center gap-1.5 font-medium">
                      <Clock size={12} /> Tomorrow, 10:00 AM
                    </div>
                    <div className="text-xs text-muted-foreground mt-1 flex items-center gap-1.5 font-medium">
                      <User size={12} /> with Sarah
                    </div>
                  </div>
                </div>
                <div className="mt-4 flex gap-2">
                  <button className="flex-1 py-2 text-xs font-bold bg-muted/50 hover:bg-muted rounded-xl transition-colors text-muted-foreground hover:text-foreground">Reschedule</button>
                  <button className="flex-1 py-2 text-xs font-bold bg-muted/50 hover:bg-muted rounded-xl transition-colors text-muted-foreground hover:text-foreground">Cancel</button>
                </div>
              </div>
            </div>

            {/* Stats */}
            <div>
              <h4 className="text-xs font-bold text-muted-foreground uppercase tracking-widest mb-4">Client Stats</h4>
              <div className="grid grid-cols-2 gap-3">
                <div className="bg-card p-4 rounded-2xl border border-border transition-colors duration-300">
                  <div className="text-xs text-muted-foreground mb-1 flex items-center gap-1 font-bold">
                    <DollarSign size={12} /> Total Spend
                  </div>
                  <div className="text-xl font-bold text-foreground">$420</div>
                </div>
                <div className="bg-card p-4 rounded-2xl border border-border transition-colors duration-300">
                  <div className="text-xs text-muted-foreground mb-1 flex items-center gap-1 font-bold">
                    <Calendar size={12} /> Visits
                  </div>
                  <div className="text-xl font-bold text-foreground">3</div>
                </div>
              </div>
            </div>

            {/* Notes */}
            <div>
              <div className="flex items-center justify-between mb-2">
                <h4 className="text-xs font-bold text-muted-foreground uppercase tracking-widest">Private Notes</h4>
                <button className="text-xs text-primary-600 hover:text-primary-500 font-bold">Edit</button>
              </div>
              <div className="bg-yellow-500/5 border border-yellow-500/20 rounded-2xl p-4 text-sm text-yellow-800 dark:text-yellow-200/80 leading-relaxed font-medium">
                Client prefers sulfate-free shampoo. Always bring a glass of water.
              </div>
            </div>

            {/* Tags */}
            <div>
              <h4 className="text-xs font-bold text-muted-foreground uppercase tracking-widest mb-4">Tags</h4>
              <div className="flex flex-wrap gap-2">
                <span className="px-2.5 py-1.5 rounded-lg bg-muted text-xs font-bold text-muted-foreground border border-border">VIP</span>
                <span className="px-2.5 py-1.5 rounded-lg bg-muted text-xs font-bold text-muted-foreground border border-border">Long Hair</span>
                <span className="px-2.5 py-1.5 rounded-lg bg-muted text-xs font-bold text-muted-foreground border border-border">Referral</span>
                <button className="w-7 h-7 rounded-lg bg-muted border border-border flex items-center justify-center text-muted-foreground hover:text-foreground hover:bg-muted/80 transition-colors">
                  +
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

export default Inbox;