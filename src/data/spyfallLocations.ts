// Built-in "preset" location pool for Spyfall's quick-start mode — generic location names (and
// per-location roles) in the spirit of the classic hidden-role party game, for groups who'd
// rather jump straight into a round than spend a few minutes building their own pool (see
// 'custom' mode for that). Each non-Spy player is dealt one of that location's roles when a
// round starts; the Spy never gets one, since they don't know the location to have a role in.
export interface SpyfallPresetLocation {
  name: string
  roles: string[]
}

export const SPYFALL_PRESET_LOCATIONS: SpyfallPresetLocation[] = [
  { name: 'Airplane', roles: ['Pilot', 'Co-Pilot', 'Flight Attendant', 'Air Marshal', 'Mechanic', 'First Class Passenger', 'Economy Passenger'] },
  { name: 'Amusement Park', roles: ['Ride Operator', 'Ticket Seller', 'Mascot', 'Security Guard', 'Food Vendor', 'Maintenance Worker', 'Visitor'] },
  { name: 'Art Museum', roles: ['Curator', 'Security Guard', 'Tour Guide', 'Artist', 'Visitor', 'Restorer', 'Gift Shop Clerk'] },
  { name: 'Bank', roles: ['Teller', 'Security Guard', 'Manager', 'Loan Officer', 'Customer', 'Armored Car Driver', 'Robber'] },
  { name: 'Beach', roles: ['Lifeguard', 'Surfer', 'Tourist', 'Ice Cream Vendor', 'Photographer', 'Fisherman', 'Volleyball Player'] },
  { name: 'Candy Factory', roles: ['Factory Worker', 'Quality Inspector', 'Manager', 'Truck Driver', 'Taste Tester', 'Machine Operator', 'Visitor'] },
  { name: 'Casino', roles: ['Dealer', 'Security Guard', 'High Roller', 'Bartender', 'Pit Boss', 'Waitress', 'Slot Machine Technician'] },
  { name: 'Cathedral', roles: ['Priest', 'Choir Singer', 'Tourist', 'Organist', 'Groundskeeper', 'Bell Ringer', 'Worshipper'] },
  { name: 'Circus Tent', roles: ['Ringmaster', 'Acrobat', 'Clown', 'Animal Trainer', 'Ticket Seller', 'Audience Member', 'Trapeze Artist'] },
  { name: 'Corporate Party', roles: ['CEO', 'Intern', 'Event Planner', 'Waiter', 'DJ', 'Photographer', 'Guest'] },
  { name: 'Day Spa', roles: ['Massage Therapist', 'Receptionist', 'Manicurist', 'Client', 'Yoga Instructor', 'Sauna Attendant', 'Manager'] },
  { name: 'Embassy', roles: ['Ambassador', 'Security Guard', 'Diplomat', 'Secretary', 'Visa Applicant', 'Translator', 'Bodyguard'] },
  { name: 'Hospital', roles: ['Doctor', 'Nurse', 'Surgeon', 'Patient', 'Receptionist', 'Paramedic', 'Anesthesiologist'] },
  { name: 'Hotel', roles: ['Concierge', 'Bellhop', 'Housekeeper', 'Manager', 'Guest', 'Doorman', 'Chef'] },
  { name: 'Military Base', roles: ['General', 'Soldier', 'Drill Sergeant', 'Mechanic', 'Medic', 'Pilot', 'Guard'] },
  { name: 'Movie Studio', roles: ['Director', 'Actor', 'Camera Operator', 'Stunt Double', 'Makeup Artist', 'Producer', 'Extra'] },
  { name: 'Ocean Liner', roles: ['Captain', 'Bartender', 'Cruise Director', 'Waiter', 'Passenger', 'Deckhand', 'Musician'] },
  { name: 'Passenger Train', roles: ['Conductor', 'Engineer', 'Ticket Inspector', 'Passenger', 'Dining Car Chef', 'Porter', 'Security Officer'] },
  { name: 'Pirate Ship', roles: ['Captain', 'First Mate', 'Cook', 'Deckhand', 'Lookout', 'Cannoneer', 'Prisoner'] },
  { name: 'Polar Station', roles: ['Scientist', 'Doctor', 'Engineer', 'Cook', 'Pilot', 'Radio Operator', 'Researcher'] },
  { name: 'Police Station', roles: ['Detective', 'Officer', 'Chief', 'Dispatcher', 'Suspect', 'Lawyer', 'Forensic Analyst'] },
  { name: 'Restaurant', roles: ['Chef', 'Waiter', 'Host', 'Dishwasher', 'Customer', 'Sommelier', 'Manager'] },
  { name: 'School', roles: ['Teacher', 'Principal', 'Student', 'Janitor', 'Coach', 'Librarian', 'Nurse'] },
  { name: 'Service Station', roles: ['Mechanic', 'Cashier', 'Manager', 'Customer', 'Tow Truck Driver', 'Tire Technician', 'Delivery Driver'] },
  { name: 'Space Station', roles: ['Astronaut', 'Commander', 'Scientist', 'Engineer', 'Doctor', 'Pilot', 'Mission Control Liaison'] },
  { name: 'Submarine', roles: ['Captain', 'Sonar Operator', 'Engineer', 'Cook', 'Navigator', 'Torpedo Officer', 'Medic'] },
  { name: 'Supermarket', roles: ['Cashier', 'Manager', 'Stock Clerk', 'Butcher', 'Customer', 'Security Guard', 'Baker'] },
  { name: 'Theater', roles: ['Director', 'Actor', 'Stagehand', 'Usher', 'Ticket Seller', 'Audience Member', 'Lighting Technician'] },
  { name: 'University', roles: ['Professor', 'Student', 'Dean', 'Librarian', 'Janitor', 'Researcher', 'Security Guard'] },
  { name: 'Zoo', roles: ['Zookeeper', 'Veterinarian', 'Tour Guide', 'Visitor', 'Ticket Seller', 'Photographer', 'Security Guard'] },
]
