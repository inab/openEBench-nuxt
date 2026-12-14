import { mount } from '@vue/test-utils';
import LoaderChartWidgets from '../../components/Widgets/LoaderChartWidgets.vue';
import '../../plugins/widget-elements';

jest.mock('@inb/oeb-widgets-graphs', () => ({}));

const waitForChart = LoaderChartWidgets.methods.waitForChart;

describe('LoaderChartWidgets', () => {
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

	it('shows the logo loader until the chart creates a plotted trace', async () => {
		const wrapper = mount(LoaderChartWidgets, {
			propsData: {
				data: {
					datalink: {
						inline_data: {
							visualization: { type: 'bar-plot' },
							challenge_participants: [{ tool_id: 'tool', metric_value: 1 }],
						},
					},
				},
			},
		});
		await new Promise((resolve) => setTimeout(resolve, 0));
		const widget = document.createElement('widget-element');
		const widgetRoot = widget.attachShadow({ mode: 'open' });
		const chart = document.createElement('bar-plot');
		const chartRoot = chart.attachShadow({ mode: 'open' });
		chart.updateComplete = Promise.resolve();
		widget.updateComplete = Promise.resolve();
		widgetRoot.appendChild(chart);
		wrapper.vm.$refs.widget = widget;
		wrapper.setData({ isChartLoading: true });
		await waitForChart.call(wrapper.vm);
		await wrapper.vm.$nextTick();
		expect(wrapper.find('[role="status"]').attributes('aria-label')).toBe(
			'Loading visualization'
		);
		expect(wrapper.find('[role="status"]').text()).toBe('');

		const plot = document.createElement('div');
		plot.className = 'js-plotly-plot';
		plot.data = [{}];
		plot.innerHTML = '<svg class="main-svg"><g class="trace"></g></svg>';
		chartRoot.appendChild(plot);
		await wrapper.vm.$nextTick();
		await wrapper.vm.$nextTick();
		expect(wrapper.find('[role="status"]').exists()).toBe(false);
		wrapper.destroy();
	});
	it('passes the prepared chart data and type to the graph widget', async () => {
		const wrapper = mount(LoaderChartWidgets, {
			propsData: {
				data: {
					_id: 'dataset-1',
					dates: { modification: '2026-01-01' },
					datalink: {
						inline_data: {
							visualization: { type: 'bar-plot', metric: 'metric-1' },
							challenge_participants: [
								{ tool_id: 'tool-1', metric_value: 42, stderr: 2 },
							],
						},
					},
				},
				metrics: [],
			},
		});

		await new Promise((resolve) => setTimeout(resolve, 0));
		await wrapper.vm.$nextTick();

		const widget = wrapper.find('widget-element');
		expect(widget.exists()).toBe(true);
		expect(widget.attributes('type')).toBe('bar-plot');
		expect(JSON.parse(widget.attributes('data'))).toMatchObject({
			_id: 'dataset-1',
			inline_data: {
				challenge_participants: [
					{ tool_id: 'tool-1', metric_value: 42, stderr: 2 },
				],
				visualization: { metric: 'metric-1', type: 'bar-plot' },
			},
		});

		wrapper.destroy();
	});

	it('shows a warning instead of loading indefinitely when rendering is slow', async () => {
		jest.useFakeTimers();
		LoaderChartWidgets.methods.waitForChart.mockImplementation(
			() => new Promise(() => {})
		);
		const wrapper = mount(LoaderChartWidgets, {
			propsData: {
				data: {
					datalink: {
						inline_data: {
							visualization: { type: 'bar-plot' },
							challenge_participants: [{ tool_id: 'tool', metric_value: 1 }],
						},
					},
				},
			},
			stubs: { VAlert: { template: '<div><slot /></div>' } },
		});
		jest.advanceTimersByTime(20000);
		await wrapper.vm.$nextTick();
		expect(wrapper.text()).toContain('taking longer than expected');
		expect(wrapper.find('.plot-loader').exists()).toBe(false);
		wrapper.destroy();
		jest.useRealTimers();
	});

	it('passes box plot summaries and the y-axis to the graph widget', async () => {
		const wrapper = mount(LoaderChartWidgets, {
			propsData: {
				data: {
					datalink: {
						inline_data: {
							visualization: {
								type: 'box-plot',
								y_axis: 'metric-1',
								optimization: 'minimum',
							},
						},
					},
					graphData: [
						{
							name: 'tool-1',
							metric_id: 'metric-1',
							q1: 1,
							mean: 2,
							median: 2,
							q3: 3,
							lowerfence: 0,
							upperfence: 4,
						},
					],
				},
				metrics: [],
			},
		});

		await new Promise((resolve) => setTimeout(resolve, 0));
		await wrapper.vm.$nextTick();

		const widget = wrapper.find('widget-element');
		const preparedData = JSON.parse(widget.attributes('data'));
		expect(widget.attributes('type')).toBe('box-plot');
		expect(preparedData.inline_data.visualization).toMatchObject({
			type: 'box-plot',
			y_axis: 'metric-1',
			optimization: 'minimum',
		});
		expect(preparedData.inline_data.challenge_participants[0]).toMatchObject({
			name: 'tool-1',
			metric_id: 'metric-1',
			q1: 1,
			median: 2,
			q3: 3,
		});

		wrapper.destroy();
	});

	it('converts shared database radar data to the graph widget format', async () => {
		const wrapper = mount(LoaderChartWidgets, {
			propsData: {
				data: {
					_id: 'radar-dataset',
					label: 'Tool A',
					dates: { modification: '2026-03-01' },
					datalink: {
						inline_data: {
							visualization: {
								type: 'radar-plot',
								dates: { modification: '2026-04-01' },
							},
							challenge_participants: [
								{ label: 'metric-1', value: 1.2, error: 0.1 },
								{ label: 'metric-2', value: 2.4 },
							],
						},
					},
				},
				metrics: [
					{
						_id: 'database-id',
						_metadata: { 'level_2:metric_id': 'metric-1' },
						title: 'Metric One',
						optimization: 'minimize',
					},
					{ _id: 'metric-2', title: 'Metric Two' },
				],
			},
		});

		await new Promise((resolve) => setTimeout(resolve, 0));
		await wrapper.vm.$nextTick();

		const widget = wrapper.find('widget-element');
		const preparedData = JSON.parse(widget.attributes('data'));
		expect(widget.attributes('type')).toBe('radar-plot');
		expect(preparedData).toMatchObject({
			_id: 'radar-dataset',
			challenge_participants: [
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
			],
			visualization: {
				dates: { modification: '2026-04-01' },
				representations: [
					{
						type: 'radar-plot',
						metrics_series: [
							{
								metric_id: 'metric-1',
								title: 'Metric One',
								optimization: 'minimize',
							},
							{ metric_id: 'metric-2', title: 'Metric Two' },
						],
					},
				],
			},
		});

		wrapper.destroy();
	});

	it('passes a selected series representation and its participant measurements unchanged', async () => {
		const representation = {
			type: 'radar-plot',
			type_group_id: 'radar-technical',
			metrics_series: [
				{ metric_id: 'duration', title: 'Duration', optimization: 'maximize' },
			],
		};
		const inlineData = {
			series_type: 'aggregation-data-series',
			dates: { modification: '2026-12-14' },
			challenge_participants: [
				{ label: 'pacbio', metric_id: 'duration', values: [{ v: 989, e: 0 }] },
			],
			visualization: { representations: [representation] },
		};
		const wrapper = mount(LoaderChartWidgets, {
			propsData: {
				data: { _id: 'series-1', datalink: { inline_data: inlineData } },
				representation,
			},
			stubs: { VAlert: { template: '<div><slot /></div>' } },
		});
		await new Promise((resolve) => setTimeout(resolve, 0));
		await wrapper.vm.$nextTick();
		const widget = wrapper.find('widget-element');
		expect(widget.attributes('type')).toBe('radar-plot');
		expect(JSON.parse(widget.attributes('data'))).toEqual({
			...inlineData,
			_id: 'series-1',
		});
		expect(wrapper.text()).toContain('radar plot uses raw values');
		wrapper.destroy();
	});

	it('passes normalization settings to a radar widget without the raw-values warning', async () => {
		const representation = {
			type: 'radar-plot',
			metrics_series: [
				{
					metric_id: 'duration',
					title: 'Duration',
					scale: 'log',
					unit: 's',
					min: 10,
					max: 10000,
					optimization: 'minimize',
				},
				{
					metric_id: 'accuracy',
					title: 'Accuracy',
					scale: 'linear',
					min: 0,
					max: 1,
					optimization: 'maximize',
				},
			],
		};
		const wrapper = mount(LoaderChartWidgets, {
			propsData: {
				data: {
					_id: 'normalized',
					datalink: {
						inline_data: {
							challenge_participants: [
								{ label: 'tool', metric_id: 'duration', values: [{ v: 100 }] },
								{ label: 'tool', metric_id: 'accuracy', values: [{ v: 0.9 }] },
							],
							visualization: { representations: [representation] },
						},
					},
				},
				representation,
			},
			stubs: { VAlert: { template: '<div><slot /></div>' } },
		});
		await new Promise((resolve) => setTimeout(resolve, 0));
		await wrapper.vm.$nextTick();
		const widgetData = JSON.parse(
			wrapper.find('widget-element').attributes('data')
		);
		expect(widgetData.visualization.representations).toEqual([representation]);
		expect(wrapper.text()).not.toContain('radar plot uses raw values');
		wrapper.destroy();
	});

	it.each([
		[{ visualization: { type: 'future-plot' } }, 'not supported yet'],
		[
			{ visualization: { type: 'bar-plot' }, challenge_participants: [] },
			'no participant results',
		],
		[{}, 'does not specify a visualization type'],
	])(
		'shows a useful empty state when a plot cannot be rendered',
		async (inlineData, message) => {
			const wrapper = mount(LoaderChartWidgets, {
				propsData: { data: { datalink: { inline_data: inlineData } } },
				stubs: { VAlert: { template: '<div><slot /></div>' } },
			});
			await wrapper.vm.$nextTick();
			expect(wrapper.find('widget-element').exists()).toBe(false);
			expect(wrapper.text()).toContain(message);
			wrapper.destroy();
		}
	);

	it('keeps raw axis names when metrics are not found', async () => {
		const wrapper = mount(LoaderChartWidgets, {
			propsData: {
				data: {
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
				metrics: [{ _id: 'other', title: 'Other' }],
			},
		});
		await new Promise((resolve) => setTimeout(resolve, 0));
		await wrapper.vm.$nextTick();
		const prepared = JSON.parse(
			wrapper.find('widget-element').attributes('data')
		);
		expect(prepared.inline_data.visualization).toMatchObject({
			x_axis: 'duration',
			y_axis: 'F1',
		});
		wrapper.destroy();
	});

	it('shows an empty state for incomplete series measurements', async () => {
		const representation = {
			type: 'radar-plot',
			metrics_series: [{ metric_id: 'duration' }],
		};
		const wrapper = mount(LoaderChartWidgets, {
			propsData: {
				data: {
					datalink: {
						inline_data: {
							visualization: { representations: [representation] },
							challenge_participants: [
								{ label: 'tool', metric_id: 'duration', values: [] },
							],
						},
					},
				},
				representation,
			},
			stubs: { VAlert: { template: '<div><slot /></div>' } },
		});
		await wrapper.vm.$nextTick();
		expect(wrapper.text()).toContain('does not contain plot data');
		expect(wrapper.find('widget-element').exists()).toBe(false);
		wrapper.destroy();
	});
});
