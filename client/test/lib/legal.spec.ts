import {COMPANY, CONTACT_EMAIL} from '@/lib/legal';

describe('legal', () => {
	it('has the contact address of the company', () => {
		expect(CONTACT_EMAIL).toBe('contact@tsopany.com');
	});

	it('has the company data', () => {
		expect(COMPANY).toEqual({name: 'Tsopany DOO', city: 'Beograd', country: 'Srbija', registry: '22166999', tax: '115501536', director: 'Predrag Stojadinović'});
	});
});
