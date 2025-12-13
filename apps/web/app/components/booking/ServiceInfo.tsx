import React from 'react';
import { Clock, Video, Globe } from 'lucide-react';

interface ServiceInfoProps {
    businessName?: string;
    serviceName?: string;
    userName?: string;
    duration?: string;
    description?: string;
}

export function ServiceInfo({
    businessName = "Ava",
    serviceName = "Consultation Call",
    userName = "Erick",
    duration = "30m",
    description = "A demo call showcasing versitask's features and how they can help your business."
}: ServiceInfoProps) {
    return (
        <div className="p-6 lg:p-8 border-b lg:border-b-0 lg:border-r border-border shrink-0 lg:w-[280px] lg:min-w-[280px]">
            <div className="flex flex-col h-full">
                <div className="mb-6">
                    <div className="h-12 w-12 rounded-full bg-muted flex items-center justify-center text-muted-foreground mb-4">
                        <span className="font-medium text-lg">{userName.charAt(0)}</span>
                    </div>
                    <p className="text-muted-foreground font-medium text-sm mb-1">{userName}</p>
                    <h1 className="text-2xl font-semibold text-foreground mb-4">{serviceName}</h1>
                    <p className="text-muted-foreground text-sm leading-relaxed mb-6">
                        {description}
                    </p>
                </div>

                <div className="space-y-4 mt-auto">
                    <div className="flex items-center text-foreground font-medium">
                        <Clock className="w-4 h-4 mr-2 text-muted-foreground" />
                        <span className="text-sm">{duration}</span>
                    </div>
                    <div className="flex items-center text-foreground font-medium">
                        <Video className="w-4 h-4 mr-2 text-muted-foreground" />
                        <span className="text-sm">Cal Video</span>
                    </div>
                    <div className="flex items-center text-foreground font-medium">
                        <Globe className="w-4 h-4 mr-2 text-muted-foreground" />
                        <span className="text-sm">America/New York</span>
                    </div>
                </div>
            </div>
        </div>
    );
}
