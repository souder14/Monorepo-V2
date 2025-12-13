export type AppointmentStatus = 'confirmed' | 'pending' | 'completed' | 'in-progress' | 'cancelled';

export type AppointmentColor = 'blue' | 'purple' | 'green' | 'orange';

export interface Appointment {
    id: number;
    client: string;
    service: string;
    start: Date;
    duration: number; // in minutes
    color: AppointmentColor;
    status: AppointmentStatus;
    price: string;
    staff: string;
    salonName?: string;
    distance?: string;
    notes?: string;
}
