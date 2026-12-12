import { jsPDF } from 'jspdf';

export interface TicketPdfData {
  pnr: string;
  ticketNumber: string;
  passengerName: string;
  flightNumber: string;
  airlineName: string;
  originCode: string;
  originCity: string;
  destinationCode: string;
  destinationCity: string;
  departureTime: string;
  arrivalTime: string;
  seatNumber: string;
  cabinClass: string;
  gate: string;
  terminal: string;
  boardingGroup: string;
  totalPaid: string;
}

export function downloadTicketPdf(data: TicketPdfData) {
  const doc = new jsPDF({ orientation: 'portrait', unit: 'mm', format: 'a4' });

  // Navy header band
  doc.setFillColor(15, 23, 42);
  doc.rect(0, 0, 210, 38, 'F');

  doc.setTextColor(255, 255, 255);
  doc.setFontSize(22);
  doc.text('AeroNexa', 18, 19);
  doc.setFontSize(10);
  doc.setTextColor(125, 211, 252);
  doc.text('ELECTRONIC PASSENGER TICKET & BOARDING RECORD', 18, 28);

  doc.setTextColor(255, 255, 255);
  doc.setFontSize(14);
  doc.text(`PNR: ${data.pnr}`, 160, 20);
  doc.setFontSize(9);
  doc.text(`TKT: ${data.ticketNumber}`, 152, 28);

  // Route Summary
  doc.setTextColor(15, 23, 42);
  doc.setFontSize(26);
  doc.text(data.originCode, 18, 60);
  doc.text('->', 65, 60);
  doc.text(data.destinationCode, 90, 60);

  doc.setFontSize(10);
  doc.setTextColor(71, 85, 105);
  doc.text(data.originCity, 18, 67);
  doc.text(data.destinationCity, 90, 67);

  // Divider
  doc.setDrawColor(226, 232, 240);
  doc.line(18, 75, 192, 75);

  // Passenger & Flight Details Grid
  doc.setFontSize(9);
  doc.setTextColor(100, 116, 139);
  doc.text('PASSENGER NAME', 18, 86);
  doc.text('FLIGHT NUMBER', 90, 86);
  doc.text('CABIN CLASS', 148, 86);

  doc.setFontSize(12);
  doc.setTextColor(15, 23, 42);
  doc.text(data.passengerName.toUpperCase(), 18, 93);
  doc.text(`${data.flightNumber} (${data.airlineName})`, 90, 93);
  doc.text(data.cabinClass, 148, 93);

  doc.setFontSize(9);
  doc.setTextColor(100, 116, 139);
  doc.text('DEPARTURE', 18, 108);
  doc.text('ARRIVAL', 90, 108);
  doc.text('SEAT / GATE', 148, 108);

  doc.setFontSize(11);
  doc.setTextColor(15, 23, 42);
  doc.text(new Date(data.departureTime).toUTCString().slice(0, 22), 18, 115);
  doc.text(new Date(data.arrivalTime).toUTCString().slice(0, 22), 90, 115);
  doc.text(`Seat ${data.seatNumber} · ${data.terminal} Gate ${data.gate}`, 148, 115);

  doc.setDrawColor(226, 232, 240);
  doc.line(18, 126, 192, 126);

  doc.setFontSize(9);
  doc.setTextColor(100, 116, 139);
  doc.text(`Boarding Group: ${data.boardingGroup}`, 18, 136);
  doc.text(`Total Fare Paid: ${data.totalPaid}`, 148, 136);

  doc.setFontSize(8);
  doc.setTextColor(148, 163, 184);
  doc.text('Issued electronically by AeroNexa Aviation Platform. Present government-issued passport at airport check-in.', 18, 275);

  doc.save(`AeroNexa-Ticket-${data.pnr}-${data.seatNumber}.pdf`);
}
