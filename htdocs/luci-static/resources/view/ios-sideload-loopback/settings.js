'use strict';
'require view';
'require form';
'require rpc';
'require ui';
'require dom';
'require poll';

var getStatus = rpc.declare({
	object: 'ios-sideload-loopback',
	method: 'status',
	expect: { '': {} },
	reject: true
});

var applySettings = rpc.declare({
	object: 'ios-sideload-loopback',
	method: 'apply',
	params: [ 'enabled', 'network', 'mode', 'blacklist', 'whitelist' ],
	expect: { '': {} },
	reject: true
});

function applyError(result) {
	switch (result.error) {
	case 'invalid_settings':
		return _('The submitted settings are invalid.');
	case 'invalid_network':
		return _('Select a network in the LAN firewall zone.');
	case 'network_unavailable':
		return _('The selected network has no active IPv4 interface.');
	case 'invalid_address':
		return _('Invalid device IPv4 address: %s').format(result.address);
	case 'outside_lan':
		return _('The address %s must belong to a device on the selected LAN.');
	case 'target_conflict':
		return _('The selected LAN already includes 10.7.0.1. Select a different LAN.');
	case 'busy':
		return _('Another change is being applied. Try again in a moment.');
	case 'write_failed':
		return _('Could not write the firewall rules.');
	case 'check_failed':
		return _('Firewall validation failed. The previous rules are still active.');
	case 'reload_failed':
		return _('Could not load the firewall rules. The previous rules were restored.');
	case 'restore_failed':
		return _('Could not restore the previous firewall rules.');
	case 'save_failed':
		return _('Could not save the loopback settings.');
	default:
		return _('Could not apply the loopback settings.');
	}
}

function statusContent(state) {
	var summary;
	if (state.enabled && state.loaded)
		summary = _('Loopback rules loaded');
	else if (state.enabled || state.present)
		summary = _('Firewall rules do not match the saved settings. Apply the settings again.');
	else
		summary = _('Loopback disabled');

	var blacklistMode = state.mode != 'whitelist';
	var addresses = blacklistMode ? state.blacklist : state.whitelist;
	var rows = (addresses || []).map(function(address) {
		var packets = (state.packets || {})[address];
		return E('tr', { 'class': 'tr' }, [
			E('td', { 'class': 'td' }, [ address ]),
			E('td', { 'class': 'td' }, [ packets == null ? '—' : String(packets) ])
		]);
	});

	return [
		E('h3', {}, [ _('Status') ]),
		E('p', {}, [ summary ]),
		state.loaded ? E('p', {}, [ _('Reflected packets'), ' ', E('strong', {}, [ String(state.reflected || 0) ]) ]) : E([]),
		rows.length ? E('table', { 'class': 'table' }, [
			E('tr', { 'class': 'tr table-titles' }, [
				E('th', { 'class': 'th' }, [ _('Device IPv4 address') ]),
				E('th', { 'class': 'th' }, [ blacklistMode ? _('Excluded packets') : _('Reflected packets') ])
			])
		].concat(rows)) : E([])
	];
}

return view.extend({
	load: function() {
		return getStatus();
	},

	render: function(state) {
		var currentNetwork = state.network || 'lan';
		var map = new form.JSONMap({
			settings: {
				enabled: state.enabled ? '1' : '0',
				network: currentNetwork,
				mode: state.mode || 'blacklist',
				blacklist: state.blacklist || [],
				whitelist: state.whitelist || []
			}
		}, _('iOS Sideload Loopback'),
		_('Return traffic sent to 10.7.0.1 to the iPhone or iPad that sent it.'));
		map.readonly = !L.hasViewPermission();

		var section = map.section(form.NamedSection, 'settings', 'settings');
		var enabled = section.option(form.Flag, 'enabled', _('Enable loopback'));
		enabled.rmempty = false;
		var network = section.option(form.ListValue, 'network', _('Trusted LAN'));
		network.rmempty = false;
		var networkNames = state.networks || [];
		networkNames.forEach(function(name) {
			network.value(name);
		});
		if (networkNames.indexOf(currentNetwork) < 0)
			network.value(currentNetwork);

		var mode = section.option(form.ListValue, 'mode', _('Access mode'));
		mode.value('blacklist', _('Blacklist'));
		mode.value('whitelist', _('Whitelist'));
		mode.rmempty = false;

		var blacklist = section.option(form.DynamicList, 'blacklist', _('Blacklisted IPv4 addresses'),
			_('Devices on the selected LAN can use loopback unless their IP address is listed here.'));
		blacklist.depends('mode', 'blacklist');
		var whitelist = section.option(form.DynamicList, 'whitelist', _('Whitelisted IPv4 addresses'),
			_('Only listed devices can use loopback. An empty whitelist allows no devices.'));
		whitelist.depends('mode', 'whitelist');
		[ blacklist, whitelist ].forEach(function(option) {
			option.datatype = 'ip4addr("nomask")';
			option.placeholder = '192.168.8.100';
			option.retain = true;
		});

		var status = E('section', { 'class': 'cbi-section' }, statusContent(state));
		var showStatus = function(value) {
			dom.content(status, statusContent(value));
		};
		poll.add(function() {
			return getStatus().then(showStatus).catch(function() {
				dom.content(status, E('p', {}, [ _('Status could not be read.') ]));
			});
		}, 5);

		var apply = ui.createHandlerFn(this, function() {
			return map.save().then(function() {
				var values = map.data.get('json', 'settings');
				return applySettings(values.enabled == '1', values.network, values.mode,
					values.blacklist || [], values.whitelist || []);
			}).then(function(result) {
				if (result.error) {
					ui.addNotification(null, E('p', {}, [ applyError(result) ]), 'danger');
					return;
				}
				showStatus(result);
			}).catch(function(error) {
				ui.addNotification(null, E('p', {}, [ error.message ]), 'danger');
			});
		});

		return map.render().then(function(node) {
			return E('div', {}, [
				node,
				status,
				!map.readonly ? E('div', { 'class': 'cbi-page-actions' }, [
					E('button', {
						'class': 'cbi-button cbi-button-apply important',
						'click': apply,
						'type': 'button'
					}, [ _('Save & Apply') ])
				]) : E([])
			]);
		});
	},

	handleSaveApply: null,
	handleSave: null,
	handleReset: null
});
