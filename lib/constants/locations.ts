import type { LocationRef } from '@/lib/types'

export interface UpazilaNode {
  name: string
  unions: string[]
}

export interface DistrictNode {
  name: string
  upazilas: UpazilaNode[]
}

export interface DivisionNode {
  name: string
  districts: DistrictNode[]
}

/** Administrative hierarchy of Bangladesh (representative subset used for demo data). */
export const BANGLADESH_LOCATIONS: DivisionNode[] = [
  {
    name: 'Dhaka',
    districts: [
      {
        name: 'Dhaka',
        upazilas: [
          { name: 'Savar', unions: ['Savar', 'Birulia', 'Pathalia', 'Ashulia'] },
          { name: 'Dhamrai', unions: ['Dhamrai', 'Kalampur', 'Suapur', 'Amta'] },
          { name: 'Keraniganj', unions: ['Keraniganj', 'Kalatia', 'Teghoria', 'Aganagar'] },
        ],
      },
      {
        name: 'Gazipur',
        upazilas: [
          { name: 'Gazipur Sadar', unions: ['Gazipur', 'Chongdigha', 'Kayaltia', 'Bhabanipur'] },
          { name: 'Kaliakair', unions: ['Kaliakair', 'Mouchak', 'Jamurki'] },
        ],
      },
      {
        name: 'Narayanganj',
        upazilas: [
          { name: 'Rupganj', unions: ['Rupganj', 'Murapara', 'Tarabo'] },
          { name: 'Sonargaon', unions: ['Sonargaon', 'Mograpara', 'Baidyer Bazar'] },
        ],
      },
      {
        name: 'Kishoreganj',
        upazilas: [
          { name: 'Kishoreganj Sadar', unions: ['Kishoreganj', 'Jasodal', 'Maizhati'] },
          { name: 'Bhairab', unions: ['Bhairab', 'Ashtagram', 'Kalika'] },
        ],
      },
      {
        name: 'Faridpur',
        upazilas: [
          { name: 'Faridpur Sadar', unions: ['Faridpur', 'Ambikapur', 'Kanaipur', 'Greda'] },
          { name: 'Bhanga', unions: ['Bhanga', 'Sadardi', 'Kundagram'] },
        ],
      },
      {
        name: 'Tangail',
        upazilas: [
          { name: 'Tangail Sadar', unions: ['Tangail', 'Karatia', 'Porabari', 'Hugra'] },
          { name: 'Mirzapur', unions: ['Mirzapur', 'Gorai', 'Banshtai'] },
        ],
      },
    ],
  },
  {
    name: 'Chattogram',
    districts: [
      {
        name: 'Chattogram',
        upazilas: [
          { name: 'Anwara', unions: ['Anwara', 'Burumchhara', 'Barasat'] },
          { name: 'Patiya', unions: ['Patiya', 'Kharandwip', 'Chhanua'] },
          { name: 'Sitakunda', unions: ['Sitakunda', 'Barabkunda', 'Bhatiari', 'Kumira'] },
        ],
      },
      {
        name: "Cox's Bazar",
        upazilas: [
          { name: 'Ukhia', unions: ['Ukhia', 'Palongkhali', 'Haldia', 'Jalia Palong'] },
          { name: 'Teknaf', unions: ['Teknaf', 'Hnila', 'Whykong', 'Baharchhara'] },
          { name: "Cox's Bazar Sadar", unions: ["Cox's Bazar", 'Jhilwanja', 'Chowfaldandi'] },
        ],
      },
      {
        name: 'Bandarban',
        upazilas: [
          { name: 'Bandarban Sadar', unions: ['Bandarban', 'Balaghata', 'Rajbila'] },
          { name: 'Lama', unions: ['Lama', 'Fasyakhali', 'Gajalia'] },
        ],
      },
      {
        name: 'Rangamati',
        upazilas: [
          { name: 'Rangamati Sadar', unions: ['Rangamati', 'Sapchhari', 'Kutukchhari'] },
          { name: 'Kaptai', unions: ['Kaptai', 'Chandraghona', 'Wagga'] },
        ],
      },
      {
        name: 'Cumilla',
        upazilas: [
          { name: 'Cumilla Sadar', unions: ['Cumilla', 'Kalirbazar', 'Amratali'] },
          { name: 'Debidwar', unions: ['Debidwar', 'Barkamta', 'Subil'] },
          { name: 'Chauddagram', unions: ['Chauddagram', 'Alkara', 'Batisa'] },
        ],
      },
      {
        name: 'Noakhali',
        upazilas: [
          { name: 'Noakhali Sadar', unions: ['Noakhali', 'Maizdi', 'Datter Hat'] },
          { name: 'Companiganj', unions: ['Basurhat', 'Char Parboti', 'Nilkamal'] },
        ],
      },
    ],
  },
  {
    name: 'Rajshahi',
    districts: [
      {
        name: 'Rajshahi',
        upazilas: [
          { name: 'Paba', unions: ['Paba', 'Haripur', 'Darshanpara'] },
          { name: 'Godagari', unions: ['Godagari', 'Matikata', 'Rishikul'] },
        ],
      },
      {
        name: 'Bogura',
        upazilas: [
          { name: 'Bogura Sadar', unions: ['Bogura', 'Namuja', 'Erula', 'Lahiri Para'] },
          { name: 'Shajahanpur', unions: ['Shajahanpur', 'Aria', 'Khotta Para'] },
        ],
      },
      {
        name: 'Pabna',
        upazilas: [
          { name: 'Ishwardi', unions: ['Ishwardi', 'Sahapur', 'Paksey'] },
          { name: 'Pabna Sadar', unions: ['Pabna', 'Dapunia', 'Maligachha'] },
        ],
      },
      {
        name: 'Sirajganj',
        upazilas: [
          { name: 'Sirajganj Sadar', unions: ['Sirajganj', 'Kalia Haripur', 'Soydabad'] },
          { name: 'Ullapara', unions: ['Ullapara', 'Salanga', 'Lahiri Mohanpur'] },
        ],
      },
      {
        name: 'Naogaon',
        upazilas: [
          { name: 'Mohadevpur', unions: ['Mohadevpur', 'Chandas', 'Safapur'] },
          { name: 'Sapahar', unions: ['Sapahar', 'Goala', 'Tilna'] },
        ],
      },
    ],
  },
  {
    name: 'Khulna',
    districts: [
      {
        name: 'Khulna',
        upazilas: [
          { name: 'Dumuria', unions: ['Dumuria', 'Magurkhali', 'Sharafpur'] },
          { name: 'Batiaghata', unions: ['Batiaghata', 'Jalma', 'Amirpur'] },
        ],
      },
      {
        name: 'Satkhira',
        upazilas: [
          { name: 'Kalaroa', unions: ['Kalaroa', 'Kushodanga', 'Deara'] },
          { name: 'Shyamnagar', unions: ['Shyamnagar', 'Burigoalini', 'Atulia', 'Munshiganj'] },
        ],
      },
      {
        name: 'Bagerhat',
        upazilas: [
          { name: 'Morrelganj', unions: ['Morrelganj', 'Jiudhara', 'Balaibunia'] },
          { name: 'Mongla', unions: ['Mongla', 'Burirdanga', 'Chila'] },
        ],
      },
      {
        name: 'Jashore',
        upazilas: [
          { name: 'Keshabpur', unions: ['Keshabpur', 'Sagardari', 'Mangolkot'] },
          { name: 'Jashore Sadar', unions: ['Jashore', 'Ichhali', 'Arabpur'] },
        ],
      },
    ],
  },
  {
    name: 'Barishal',
    districts: [
      {
        name: 'Barishal',
        upazilas: [
          { name: 'Barishal Sadar', unions: ['Barishal', 'Jagua', 'Kashipur', 'Charkaua'] },
          { name: 'Bakerganj', unions: ['Bakerganj', 'Durgapasha', 'Farazganj'] },
        ],
      },
      {
        name: 'Patuakhali',
        upazilas: [
          { name: 'Kalapara', unions: ['Kalapara', 'Lalua', 'Dhankhali'] },
          { name: 'Dashmina', unions: ['Dashmina', 'Basaraballav', 'Alipur'] },
        ],
      },
      {
        name: 'Bhola',
        upazilas: [
          { name: 'Char Fasson', unions: ['Char Fasson', 'Bheduria', 'Dhal Char'] },
          { name: 'Bhola Sadar', unions: ['Bhola', 'Illisha', 'Dakshin Dighaldi'] },
        ],
      },
      {
        name: 'Barguna',
        upazilas: [
          { name: 'Patharghata', unions: ['Patharghata', 'Kalmegha', 'Nachnapara'] },
          { name: 'Amtali', unions: ['Amtali', 'Arpangasia', 'Kukua'] },
        ],
      },
    ],
  },
  {
    name: 'Sylhet',
    districts: [
      {
        name: 'Sylhet',
        upazilas: [
          { name: 'Companiganj', unions: ['Companiganj', 'Islampur', 'Telikhal'] },
          { name: 'Gowainghat', unions: ['Gowainghat', 'Alirgaon', 'Lengura'] },
          { name: 'Sylhet Sadar', unions: ['Khadimnagar', 'Tuker Bazar', 'Baraigram'] },
        ],
      },
      {
        name: 'Sunamganj',
        upazilas: [
          { name: 'Chhatak', unions: ['Chhatak', 'Jahidpur', 'Chhaila'] },
          { name: 'Tahirpur', unions: ['Tahirpur', 'Badaghat', 'Balijuri'] },
        ],
      },
      {
        name: 'Moulvibazar',
        upazilas: [
          { name: 'Kamalganj', unions: ['Kamalganj', 'Adampur', 'Rahimpur'] },
          { name: 'Kulaura', unions: ['Kulaura', 'Sharifpur', 'Fultala'] },
        ],
      },
      {
        name: 'Habiganj',
        upazilas: [
          { name: 'Madhabpur', unions: ['Madhabpur', 'Chhatiain', 'Dharma Ghar'] },
          { name: 'Nabiganj', unions: ['Nabiganj', 'Inatganj', 'Paniumda'] },
        ],
      },
    ],
  },
  {
    name: 'Rangpur',
    districts: [
      {
        name: 'Rangpur',
        upazilas: [
          { name: 'Gangachara', unions: ['Gangachara', 'Laxmitari', 'Alam'] },
          { name: 'Badarganj', unions: ['Badarganj', 'Bishnupur', 'Kalupara'] },
        ],
      },
      {
        name: 'Kurigram',
        upazilas: [
          { name: 'Chilmari', unions: ['Chilmari', 'Thanahat', 'Ramna'] },
          { name: 'Ulipur', unions: ['Ulipur', 'Bazra', 'Begumganj'] },
        ],
      },
      {
        name: 'Gaibandha',
        upazilas: [
          { name: 'Saghata', unions: ['Saghata', 'Bonarpara', 'Jummerbari'] },
          { name: 'Sundarganj', unions: ['Sundarganj', 'Chandipur', 'Sonarpara'] },
        ],
      },
      {
        name: 'Nilphamari',
        upazilas: [
          { name: 'Dimla', unions: ['Dimla', 'Khalisha Chapani', 'Dangapara'] },
          { name: 'Domar', unions: ['Domar', 'Chilahati', 'Jorabari'] },
        ],
      },
    ],
  },
  {
    name: 'Mymensingh',
    districts: [
      {
        name: 'Mymensingh',
        upazilas: [
          { name: 'Muktagachha', unions: ['Muktagachha', 'Dulla', 'Kushmail', 'Paranganj'] },
          { name: 'Haluaghat', unions: ['Haluaghat', 'Dhara', 'Amtail'] },
        ],
      },
      {
        name: 'Jamalpur',
        upazilas: [
          { name: 'Islampur', unions: ['Islampur', 'Kulkandi', 'Noarpara'] },
          { name: 'Dewanganj', unions: ['Dewanganj', 'Chukaibari', 'Charamkhawa'] },
        ],
      },
      {
        name: 'Netrokona',
        upazilas: [
          { name: 'Khaliajuri', unions: ['Khaliajuri', 'Chakua', 'Krishnapur'] },
          { name: 'Mohanganj', unions: ['Maghan', 'Suair', 'Samaj Sahildeo'] },
        ],
      },
      {
        name: 'Sherpur',
        upazilas: [
          { name: 'Jhenaigati', unions: ['Jhenaigati', 'Malijhikanda', 'Hatibandha'] },
          { name: 'Nalitabari', unions: ['Nalitabari', 'Rupnarayankura', 'Jogania'] },
        ],
      },
    ],
  },
]

export const VILLAGES = [
  'Uttar Para',
  'Dakshin Para',
  'Purbo Para',
  'Paschim Para',
  'Bazar Para',
  'Char Para',
  'Notun Para',
  'Khal Para',
  'Bepari Para',
  'Majhipara',
]

export const WARDS = ['01', '02', '03', '04', '05', '06', '07', '08', '09']

export function getDivisionNames(): string[] {
  return BANGLADESH_LOCATIONS.map((division) => division.name)
}

export function getDistricts(division: string): DistrictNode[] {
  return BANGLADESH_LOCATIONS.find((node) => node.name === division)?.districts ?? []
}

export function getUpazilas(division: string, district: string): UpazilaNode[] {
  return getDistricts(division).find((node) => node.name === district)?.upazilas ?? []
}

export function getUnions(division: string, district: string, upazila: string): string[] {
  return getUpazilas(division, district).find((node) => node.name === upazila)?.unions ?? []
}

export function formatLocation(location: LocationRef): string {
  return `${location.village}, ${location.union} Union, ${location.upazila}, ${location.district}`
}

export function formatLocationShort(location: LocationRef): string {
  return `${location.upazila}, ${location.district}`
}
