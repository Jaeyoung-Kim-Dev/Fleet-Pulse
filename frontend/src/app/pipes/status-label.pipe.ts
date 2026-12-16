import { Pipe, PipeTransform } from '@angular/core';

const STATUS_LABELS: Record<string, string> = {
  Active: 'Active',
  InShop: 'In Shop',
  OutOfService: 'Out of Service',
  Open: 'Open',
  InProgress: 'In Progress',
  Completed: 'Completed',
  Cancelled: 'Cancelled',
};

@Pipe({
  name: 'statusLabel',
  standalone: true,
})
export class StatusLabelPipe implements PipeTransform {
  transform(value: string | null | undefined): string {
    if (!value) return '';
    return STATUS_LABELS[value] ?? value.replace(/([a-z])([A-Z])/g, '$1 $2');
  }
}
