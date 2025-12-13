export interface DaySchedule {
  day: string;
  isOpen: boolean;
  openTime: string;
  closeTime: string;
}

export interface ServiceItem {
  name: string;
  duration: number; // minutes
  price: number;
}

export async function parseHours(text: string): Promise<DaySchedule[]> {
    return [
        { day: 'Monday', isOpen: true, openTime: '09:00', closeTime: '17:00' },
        { day: 'Tuesday', isOpen: true, openTime: '09:00', closeTime: '17:00' },
        { day: 'Wednesday', isOpen: true, openTime: '09:00', closeTime: '17:00' },
        { day: 'Thursday', isOpen: true, openTime: '09:00', closeTime: '17:00' },
        { day: 'Friday', isOpen: true, openTime: '09:00', closeTime: '17:00' },
        { day: 'Saturday', isOpen: false, openTime: '09:00', closeTime: '17:00' },
        { day: 'Sunday', isOpen: false, openTime: '09:00', closeTime: '17:00' },
    ];
}

export async function parseServices(text: string): Promise<ServiceItem[]> {
    return [
        { name: 'Haircut', duration: 60, price: 50 },
        { name: 'Color', duration: 120, price: 100 },
    ];
}