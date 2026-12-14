import { mount } from '@vue/test-utils';
import ParticipantsPage from '../../pages/benchmarking/_community/_id/participants.vue';
import LoaderChartWidgets from '../../components/Widgets/LoaderChartWidgets.vue';
import '../../plugins/widget-elements';

jest.mock('@inb/oeb-widgets-graphs', () => ({}));

describe('participants radar plot', () => {
	beforeEach(() => {
		jest
			.spyOn(LoaderChartWidgets.methods, 'waitForChart')
			.mockImplementation(function () {
				this.isChartLoading = false;
				clearTimeout(this.chartTimeout);
			});
	});

	afterEach(() => {
		jest.restoreAllMocks();
	});

	it('shows loading feedback before displaying the empty state', async () => {
		let resolveChallenge;
		const store = {
			challenge: {
				getters: {
					participants: () => [],
					metrics: () => [],
					challenge: () => ({}),
				},
				actions: {
					getChallenge: () =>
						new Promise((resolve) => {
							resolveChallenge = resolve;
						}),
				},
				state: () => ({
					loading: { challenge: false, participants: false, metrics: false },
					challenge: {},
					error: false,
				}),
			},
			community: {
				getters: {
					currentEvent: () => null,
					community: () => ({}),
				},
				actions: { getCommunity: jest.fn() },
				state: () => ({ loading: {}, community: {} }),
			},
		};
		const componentMocks = createComponentMocks({ store });
		const wrapper = mount(ParticipantsPage, {
			...componentMocks,
			mocks: {
				...componentMocks.mocks,
				$route: {
					params: { community: 'OEBC010', id: 'challenge-1' },
					query: {},
				},
			},
		});

		expect(wrapper.text()).not.toContain(
			'No participants and metrics available.'
		);

		resolveChallenge();
		await new Promise((resolve) => setTimeout(resolve, 0));
		await wrapper.vm.$nextTick();

		expect(wrapper.text()).toContain('No participants and metrics available.');
		wrapper.destroy();
	});

	it('renders participant assessment values as a radar chart', async () => {
		const participant = {
			_id: 'participant-1',
			participant_label: 'Tool A',
			assessments: [
				{
					_metadata: { 'level_2:metric_id': 'metric-1' },
					depends_on: { metrics_id: 'metric-1' },
					dates: { modification: '2026-03-01' },
					datalink: { inline_data: { value: 1.2, error: 0.1 } },
				},
				{
					_metadata: { 'level_2:metric_id': 'metric-2' },
					depends_on: { metrics_id: 'metric-2' },
					datalink: { inline_data: { value: 2.4 } },
				},
			],
		};
		const metrics = [
			{
				_id: 'metric-1',
				_metadata: { 'level_2:metric_id': 'metric-1' },
				title: 'Metric One',
			},
			{
				_id: 'metric-2',
				_metadata: { 'level_2:metric_id': 'metric-2' },
				title: 'Metric Two',
			},
		];
		const store = {
			challenge: {
				getters: {
					participants: () => [participant],
					metrics: () => metrics,
					challenge: () => ({
						_id: 'challenge-1',
						challenge_label: 'Challenge',
						name: 'Test challenge',
					}),
				},
				actions: { getChallenge: jest.fn() },
				state: () => ({
					loading: { challenge: false, participants: false, metrics: false },
					challenge: { _id: 'challenge-1' },
				}),
			},
			community: {
				getters: {
					currentEvent: () => null,
					community: () => ({}),
				},
				actions: { getCommunity: jest.fn() },
				state: () => ({
					loading: {},
					community: {},
				}),
			},
		};
		const componentMocks = createComponentMocks({ store });
		const wrapper = mount(ParticipantsPage, {
			...componentMocks,
			mocks: {
				...componentMocks.mocks,
				$route: {
					params: { community: 'OEBC010', id: 'challenge-1' },
					query: {},
				},
			},
			stubs: {
				...componentMocks.stubs,
				ChallengeParticipantMetricsTable: true,
			},
		});

		await wrapper.vm.$nextTick();
		await new Promise((resolve) => setTimeout(resolve, 0));
		await wrapper.vm.$nextTick();

		const widget = wrapper.find('widget-element');
		expect(widget.exists()).toBe(true);
		expect(widget.attributes('type')).toBe('radar-plot');
		expect(
			JSON.parse(widget.attributes('data')).challenge_participants
		).toEqual([
			{
				label: 'Tool A',
				metric_id: 'metric-1',
				values: [{ v: 1.2, e: 0.1 }],
			},
			{
				label: 'Tool A',
				metric_id: 'metric-2',
				values: [{ v: 2.4, e: 0 }],
			},
		]);

		wrapper.destroy();
	});
});
