import { mount } from '@vue/test-utils';
import ChallengePlotsPage from '../../pages/benchmarking/_community/_id/index.vue';
import LoaderChartWidgets from '../../components/Widgets/LoaderChartWidgets.vue';
import '../../plugins/widget-elements';

jest.mock('@inb/oeb-widgets-graphs', () => ({}));

describe('challenge plots', () => {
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

	it('shows the plot type, metric count and unique tools and disambiguates duplicates', () => {
		const representation = {
			type: 'radar-plot',
			type_group_id: 'radar-technical',
			metrics_series: ['F1', 'FP', 'duration', 'rchar', 'peak_rss'].map(
				(metricId) => ({ metric_id: metricId })
			),
		};
		const datasets = ['first', 'second'].map((_id) => ({
			_id,
			datalink: {
				inline_data: {
					challenge_participants: [
						{ label: 'pacbio' },
						{ label: 'ont' },
						{ label: 'pacbio' },
					],
					visualization: { representations: [representation] },
				},
			},
		}));
		const plots = ChallengePlotsPage.computed.plots.call({ datasets });
		expect(plots[0].label).toBe(
			'Technical radar plot | 5 metrics | pacbio + ont (first)'
		);
		expect(plots[1].label).toContain('(second)');
		expect(plots[0].fullLabel).toBe('pacbio + ont');
	});

	it('summarizes long tool lists and works when tools are missing', () => {
		const visualization = {
			representations: [
				{ type: 'radar-plot', metrics_series: [{ metric_id: 'F1' }] },
			],
		};
		const datasets = [
			{
				_id: 'many',
				datalink: {
					inline_data: {
						visualization,
						challenge_participants: [
							{ label: 'A' },
							{ label: 'B' },
							{ label: 'C' },
							{ label: 'D' },
						],
					},
				},
			},
			{ _id: 'missing', datalink: { inline_data: { visualization } } },
		];
		const plots = ChallengePlotsPage.computed.plots.call({ datasets });
		expect(plots[0].label).toBe('Radar plot | 1 metric | A + B + 2 more');
		expect(plots[0].fullLabel).toBe('A + B + C + D');
		expect(plots[1].label).toBe('Radar plot | 1 metric');
		expect(plots[1].fullLabel).toBeUndefined();
	});

	it('shortens long tool names while preserving them in the tooltip', () => {
		const tool = 'A very long tool name used for testing';
		const datasets = [
			{
				_id: 'series',
				datalink: {
					inline_data: {
						challenge_participants: [{ label: tool }],
						visualization: {
							representations: [
								{ type: 'radar-plot', metrics_series: [{ metric_id: 'F1' }] },
							],
						},
					},
				},
			},
		];
		const [plot] = ChallengePlotsPage.computed.plots.call({ datasets });
		expect(plot.label).toBe('Radar plot | 1 metric | A very long tool ...');
		expect(plot.fullLabel).toContain(tool);
	});

	it('shows labelled options and renders a selected series representation', async () => {
		const representation = {
			type: 'radar-plot',
			type_group_id: 'radar-technical',
			metrics_series: [{ metric_id: 'duration', title: 'Duration' }],
		};
		const datasets = [
			{
				_id: 'scatter',
				datalink: {
					inline_data: {
						visualization: {
							type: '2D-plot',
							x_axis: 'duration',
							y_axis: 'F1',
						},
						challenge_participants: [
							{ tool_id: 'pacbio', metric_x: 989, metric_y: 1 },
						],
					},
				},
			},
			{
				_id: 'series',
				datalink: {
					inline_data: {
						visualization: { representations: [representation] },
						challenge_participants: [
							{
								label: 'pacbio',
								metric_id: 'duration',
								values: [{ v: 989, e: 0 }],
							},
						],
					},
				},
			},
		];
		const componentMocks = createComponentMocks({
			store: {
				challenge: {
					getters: {
						datasetsList: () => datasets,
						metrics: () => [],
						challenge: () => ({
							_id: 'challenge-1',
							challenge_label: 'Challenge',
						}),
					},
					state: () => ({
						loading: { challenge: false, datasets: false },
						challenge: { _id: 'challenge-1' },
						error: false,
					}),
				},
				community: {
					getters: { currentEvent: () => null, community: () => ({}) },
					actions: { getCommunity: jest.fn() },
				},
			},
		});
		const wrapper = mount(ChallengePlotsPage, {
			...componentMocks,
			mocks: {
				...componentMocks.mocks,
				$route: {
					params: { community: 'OEBC018', id: 'challenge-1' },
					query: {},
				},
			},
		});
		expect(wrapper.text()).toContain('duration + F1');
		expect(wrapper.vm.plots[1].label).toBe(
			'Technical radar plot | 1 metric | pacbio'
		);

		wrapper.vm.$store.state.challenge.loading.datasets = true;
		await wrapper.vm.$nextTick();
		expect(wrapper.find('[role="status"]').attributes('aria-label')).toBe(
			'Loading visualization'
		);
		wrapper.vm.$store.state.challenge.loading.datasets = false;
		await wrapper.vm.$nextTick();

		LoaderChartWidgets.methods.waitForChart.mockImplementation(
			() => new Promise(() => {})
		);
		wrapper.setData({ tab: 1 });
		await new Promise((resolve) => setTimeout(resolve, 0));
		await wrapper.vm.$nextTick();
		expect(wrapper.find('.plot-loader').exists()).toBe(true);
		expect(wrapper.find('widget-element').attributes('type')).toBe(
			'radar-plot'
		);
		expect(wrapper.text()).toContain(
			'This radar plot compares participant results'
		);
		wrapper.destroy();
	});
});
