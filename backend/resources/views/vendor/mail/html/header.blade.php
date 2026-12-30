@props(['url'])
<tr>
<td class="header" style="text-align: center; padding: 25px 0 15px 0;">
<a href="{{ $url }}" style="display: inline-block; text-decoration: none;">
    <img src="{{ rtrim(config('app.frontend_url'), '/') }}/logo_bims_lengkap.png" class="logo" style="height: auto; width: 132px; max-width: 100%; display: block; margin: 0 auto; border: 0;" alt="BIMS">
</a>
</td>
</tr>
