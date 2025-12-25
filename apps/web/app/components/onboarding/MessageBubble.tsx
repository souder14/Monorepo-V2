import React from 'react';
import { User, Sparkles } from 'lucide-react';
import { cn } from '../../lib/utils';
import type { Message } from '../../lib/chat-onboarding/types';

interface MessageBubbleProps {
    message: Message;
}

export function MessageBubble({ message }: MessageBubbleProps): React.ReactElement {
    const isAva = message.sender === 'ava';

    // Format timestamp (e.g., "10:30 AM")
    const formattedTime = new Intl.DateTimeFormat('en-US', {
        hour: 'numeric',
        minute: 'numeric',
        hour12: true
    }).format(message.timestamp);

    return (
        <div
            className={cn(
                "flex w-full gap-3 mb-4",
                isAva ? "justify-start" : "justify-end"
            )}
        >
            {/* Ava's Avatar */}
            {isAva && (
                <div className="flex-shrink-0 w-8 h-8 rounded-full bg-gradient-to-br from-indigo-500 to-purple-600 flex items-center justify-center text-white shadow-sm">
                    <Sparkles size={14} />
                </div>
            )}

            <div
                className={cn(
                    "flex flex-col max-w-[80%]",
                    isAva ? "items-start" : "items-end"
                )}
            >
                {/* Message Bubble */}
                <div
                    className={cn(
                        "px-4 py-2.5 rounded-2xl shadow-sm text-sm leading-relaxed",
                        isAva
                            ? "bg-white border border-slate-200 text-slate-800 rounded-tl-none"
                            : "bg-indigo-600 text-white rounded-tr-none"
                    )}
                >
                    {message.content}
                </div>

                {/* Timestamp */}
                <span className="text-[10px] text-slate-400 mt-1 px-1">
                    {formattedTime}
                </span>
            </div>

            {/* User's Avatar */}
            {!isAva && (
                <div className="flex-shrink-0 w-8 h-8 rounded-full bg-slate-200 flex items-center justify-center text-slate-500">
                    <User size={16} />
                </div>
            )}
        </div>
    );
};

export default MessageBubble;
